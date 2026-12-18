import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, writeFile, readdir, rm, symlink, chmod } from 'node:fs/promises';
import path from 'node:path';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';
import sharp from 'sharp';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';
import {
	createPhotoEditor,
	createPhotoEditorMiddleware,
	photoEditorPlugin
} from './photo-editor.ts';
import { photoSlotNames, photoSlots } from '../src/lib/photo-slots.ts';

const sourceDirectory = 'src/lib/assets/photos';
const manifestFile = 'src/lib/photo-assignments.json';
const rendered = (root: string, src: string) => path.join(root, 'static', src.split('?')[0]);

async function fixture(t: { after: (fn: () => Promise<void>) => void }, populated = true) {
	assert.ok(process.env.TMPDIR, 'Set TMPDIR to a unique disk-backed test run directory');
	const root = await mkdtemp(path.join(process.env.TMPDIR, 'photo-editor-'));
	t.after(() => rm(root, { recursive: true, force: true }));
	await mkdir(path.join(root, sourceDirectory), { recursive: true });
	await writeFile(path.join(root, manifestFile), '{"version":1,"slots":{}}\n');
	const original = await sharp({
		create: { width: 1200, height: 800, channels: 3, background: '#bd6611' }
	})
		.jpeg()
		.withMetadata({ orientation: 6 })
		.toBuffer();
	if (populated) {
		await writeFile(path.join(root, sourceDirectory, 'ROTATED.JPG'), original);
		await sharp({ create: { width: 100, height: 60, channels: 3, background: 'blue' } })
			.png()
			.toFile(path.join(root, sourceDirectory, 'small.png'));
	}
	const warnings: string[] = [];
	const editor = createPhotoEditor(root, (message) => warnings.push(message));
	const library = await editor.library();
	const input = {
		slot: 1,
		sourceId: library.images.find((photo) => photo.name === 'ROTATED.JPG')?.id ?? '',
		maxWidth: 640,
		alt: 'Portrait'
	};
	return { root, editor, input, original, warnings };
}

test('empty library works; exact two-slot identities are stable', async (t) => {
	const { editor } = await fixture(t, false);
	assert.deepEqual(await editor.library(), { images: [], manifest: { version: 1, slots: {} } });
	assert.deepEqual(photoSlots, { about: { portrait: 1, everyday: 2 } });
	assert.deepEqual(photoSlotNames, { 1: 'about-portrait', 2: 'about-everyday' });
	assert.deepEqual((await editor.empty({ slot: 1 })).manifest.emptySlots, [1]);
});

test('orients, bounds size, strips metadata, thumbnails, persists, clears and never edits originals', async (t) => {
	const { root, editor, input, original } = await fixture(t);
	const initial = await editor.library();
	assert.equal(initial.images[0].width, 800);
	assert.equal(initial.images[0].height, 1200);
	const thumbnail = await sharp(await editor.thumbnail(input.sourceId)).metadata();
	assert.equal(thumbnail.format, 'webp');
	assert.ok(thumbnail.width! <= 240 && thumbnail.height! <= 240);
	const saved = (await editor.assign(input)).manifest.slots['1'];
	assert.equal(saved.width, 640);
	assert.equal(saved.height, 960);
	assert.match(saved.src, /^\/images\/slots\/about-portrait\.webp\?v=[a-f0-9]{16}$/);
	const output = await sharp(await readFile(rendered(root, saved.src))).metadata();
	assert.equal(output.format, 'webp');
	assert.equal(output.width, 640);
	assert.equal(output.height, 960);
	assert.equal(output.exif, undefined);
	const small = initial.images.find((photo) => photo.name === 'small.png')!;
	const other = (await editor.assign({ ...input, slot: 2, sourceId: small.id })).manifest.slots[
		'2'
	];
	assert.equal(other.width, 100);
	assert.equal(other.height, 60);
	assert.equal(other.filename, 'about-everyday');
	assert.deepEqual((await createPhotoEditor(root).library()).manifest.slots['1'], saved);
	await editor.clear({ slot: 1 });
	await assert.rejects(readFile(rendered(root, saved.src)), { code: 'ENOENT' });
	assert.deepEqual((await editor.library()).manifest.slots['2'], other);
	assert.deepEqual(await readFile(path.join(root, sourceDirectory, 'ROTATED.JPG')), original);
});

test('serializes saves; fixed exports and hashes do not grow; replacement changes version', async (t) => {
	const { root, editor, input } = await fixture(t);
	await Promise.all([editor.assign(input), editor.assign({ ...input, slot: 2 })]);
	const first = (await editor.library()).manifest.slots['1'];
	assert.equal(
		(await editor.assign({ ...input, alt: 'New description' })).manifest.slots['1'].src,
		first.src
	);
	assert.notEqual(
		(await editor.assign({ ...input, maxWidth: 320 })).manifest.slots['1'].src,
		first.src
	);
	assert.deepEqual((await readdir(path.join(root, 'static/images/slots'))).sort(), [
		'about-everyday.webp',
		'about-portrait.webp'
	]);
});

test('empty and placeholder transitions persist and preserve other slots and originals', async (t) => {
	const { root, editor, input, original } = await fixture(t);
	const assigned = (await editor.assign(input)).manifest.slots['1'];
	const other = (await editor.assign({ ...input, slot: 2 })).manifest.slots['2'];
	const empty = (await editor.empty({ slot: 1 })).manifest;
	assert.deepEqual(empty, { version: 1, slots: { '2': other }, emptySlots: [1] });
	assert.deepEqual((await createPhotoEditor(root).library()).manifest, empty);
	assert.deepEqual((await editor.empty({ slot: 1 })).manifest, empty);
	await assert.rejects(readFile(rendered(root, assigned.src)), { code: 'ENOENT' });
	assert.equal((await editor.assign(input)).manifest.emptySlots, undefined);
	await editor.empty({ slot: 1 });
	assert.equal((await editor.clear({ slot: 1 })).manifest.emptySlots, undefined);
	assert.deepEqual(await readFile(path.join(root, sourceDirectory, 'ROTATED.JPG')), original);
});

test('rejects nonmember slots, unsafe inputs and malformed manifests without resetting user data', async (t) => {
	const { root, editor, input } = await fixture(t);
	for (const slot of [0, 3, 12, 34, 35, 1.5, '1', null, true]) {
		await assert.rejects(editor.assign({ ...input, slot }), { status: 400 });
		await assert.rejects(editor.clear({ slot }), { status: 400 });
		await assert.rejects(editor.empty({ slot }), { status: 400 });
	}
	for (const maxWidth of [319, 3841, 640.5, '640', null])
		await assert.rejects(editor.assign({ ...input, maxWidth }));
	for (const sourceId of ['../escape', '', 'a'.repeat(64)])
		await assert.rejects(editor.assign({ ...input, sourceId }));
	await assert.rejects(editor.assign({ ...input, alt: 'a'.repeat(501) }));
	const saved = (await editor.assign(input)).manifest;
	const target = path.join(root, manifestFile);
	for (const broken of [
		'{',
		'{"version":2,"slots":{}}',
		'{"version":1,"slots":[]}',
		JSON.stringify({ ...saved, slots: { '3': saved.slots['1'] } }),
		JSON.stringify({ ...saved, slots: { '2': saved.slots['1'] } }),
		...[null, [1], [3], [2, 2], ['2']].map((emptySlots) => JSON.stringify({ ...saved, emptySlots }))
	]) {
		await writeFile(target, broken);
		await assert.rejects(editor.library());
		await assert.rejects(editor.assign(input));
		await assert.rejects(editor.clear({ slot: 1 }));
		await assert.rejects(editor.empty({ slot: 1 }));
		assert.equal(await readFile(target, 'utf8'), broken);
	}
	await writeFile(target, JSON.stringify(saved));
	assert.ok((await editor.assign(input)).manifest.slots['1']);
});

test('skips corrupt and symlinked sources; cached paths and output/manifest parents remain checked', async (t) => {
	const { root, editor, input, original, warnings } = await fixture(t);
	await writeFile(path.join(root, sourceDirectory, 'broken.jpg'), 'broken');
	await symlink(path.join(root, sourceDirectory), path.join(root, sourceDirectory, 'loop'));
	await symlink(
		path.join(root, sourceDirectory, 'ROTATED.JPG'),
		path.join(root, sourceDirectory, 'link.jpg')
	);
	assert.equal((await editor.library()).images.length, 2);
	assert.ok(warnings.length >= 3);
	await rm(path.join(root, sourceDirectory, 'ROTATED.JPG'));
	await writeFile(path.join(root, 'outside.jpg'), original);
	await symlink(path.join(root, 'outside.jpg'), path.join(root, sourceDirectory, 'ROTATED.JPG'));
	await assert.rejects(editor.thumbnail(input.sourceId), /Unsafe path/);
	await assert.rejects(editor.assign(input), /Unsafe path/);
	await rm(path.join(root, sourceDirectory, 'ROTATED.JPG'));
	await writeFile(path.join(root, sourceDirectory, 'ROTATED.JPG'), original);
	await mkdir(path.join(root, 'elsewhere'));
	await symlink(path.join(root, 'elsewhere'), path.join(root, 'static'));
	await assert.rejects(editor.assign(input), /Unsafe path/);
	assert.deepEqual(await readdir(path.join(root, 'elsewhere')), []);
	await rm(path.join(root, manifestFile));
	await writeFile(path.join(root, 'elsewhere/manifest.json'), '{"version":1,"slots":{}}');
	await symlink(path.join(root, 'elsewhere/manifest.json'), path.join(root, manifestFile));
	await assert.rejects(editor.clear({ slot: 1 }), /Unsafe path/);
});

test('foreign outputs and symlinked outputs cannot be overwritten or deleted', async (t) => {
	const { root, editor, input, original } = await fixture(t);
	const directory = path.join(root, 'static/images/slots');
	await mkdir(directory, { recursive: true });
	const target = path.join(directory, 'about-portrait.webp');
	await writeFile(target, 'foreign');
	await assert.rejects(editor.assign(input), /not owned/);
	await editor.clear({ slot: 1 });
	assert.equal(await readFile(target, 'utf8'), 'foreign');
	await rm(target);
	await editor.assign(input);
	await writeFile(target, 'foreign replacement');
	await assert.rejects(editor.assign(input), /not owned/);
	await editor.empty({ slot: 1 });
	assert.equal(await readFile(target, 'utf8'), 'foreign replacement');
	await rm(target);
	await editor.assign(input);
	await rm(target);
	await symlink(path.join(root, sourceDirectory, 'ROTATED.JPG'), target);
	await assert.rejects(editor.assign(input), /Unsafe path/);
	await editor.empty({ slot: 1 });
	assert.deepEqual(await readFile(target), original);
});

test('oversized rasters fail in scans and cached source decoding without allocating large fixtures', async (t) => {
	const { root, editor, input, warnings } = await fixture(t);
	const small = (await editor.library()).images.find((photo) => photo.name === 'small.png')!;
	const target = path.join(root, sourceDirectory, small.name);
	const oversized = await readFile(target);
	oversized.writeUInt32BE(8000, 16);
	oversized.writeUInt32BE(8000, 20);
	oversized.writeUInt32BE(crc32(oversized.subarray(12, 29)), 29);
	await writeFile(target, oversized);
	await assert.rejects(editor.thumbnail(small.id), /pixel limit/i);
	await assert.rejects(editor.assign({ ...input, sourceId: small.id }), /pixel limit/i);
	assert.equal((await editor.library()).images.length, 1);
	assert.ok(warnings.some((warning) => /pixel limit/i.test(warning)));
});

test('persistence failures roll back new and replacement exports; queue recovers', async (t) => {
	if (process.getuid?.() === 0) return t.skip('Requires non-root permission checks');
	const { root, editor, input } = await fixture(t);
	const saved = (await editor.assign(input)).manifest.slots['1'];
	const before = await readFile(path.join(root, manifestFile));
	const bytes = await readFile(rendered(root, saved.src));
	const directory = path.join(root, 'src/lib');
	await chmod(directory, 0o555);
	try {
		await assert.rejects(editor.assign({ ...input, maxWidth: 320 }), /EACCES/);
		assert.deepEqual(await readFile(rendered(root, saved.src)), bytes);
		await assert.rejects(editor.assign({ ...input, slot: 2 }), /EACCES/);
		assert.deepEqual(await readdir(path.join(root, 'static/images/slots')), [
			'about-portrait.webp'
		]);
		await assert.rejects(editor.clear({ slot: 1 }), /EACCES/);
		await assert.rejects(editor.empty({ slot: 1 }), /EACCES/);
		assert.deepEqual(await readFile(path.join(root, manifestFile)), before);
	} finally {
		await chmod(directory, 0o755);
	}
	assert.equal((await editor.assign({ ...input, maxWidth: 320 })).manifest.slots['1'].width, 320);
});

test('failed export deletion preserves assignment and permits retry after permissions recover', async (t) => {
	if (process.getuid?.() === 0) return t.skip('Requires non-root permission checks');
	const { root, editor, input } = await fixture(t);
	const directory = path.join(root, 'static/images/slots');
	await editor.assign(input);
	for (const action of ['clear', 'empty'] as const) {
		const before = await readFile(path.join(root, manifestFile));
		const assigned = (await editor.library()).manifest.slots['1'];
		const bytes = await readFile(rendered(root, assigned.src));
		await chmod(directory, 0o555);
		try {
			await assert.rejects(editor[action]({ slot: 1 }), /EACCES/);
			assert.deepEqual(await readFile(path.join(root, manifestFile)), before);
			assert.deepEqual(await readFile(rendered(root, assigned.src)), bytes);
		} finally {
			await chmod(directory, 0o755);
		}
		assert.equal((await editor.assign({ ...input, alt: action })).manifest.slots['1'].alt, action);
		await editor[action]({ slot: 1 });
		await assert.rejects(readFile(rendered(root, assigned.src)), { code: 'ENOENT' });
		await editor.assign(input);
	}
});

test('HTTP checks local address, exact Host/Origin, methods, JSON and body size; no rename API', async (t) => {
	const { editor, input } = await fixture(t);
	let origin = '';
	const middleware = createPhotoEditorMiddleware(editor, () => origin);
	const server = createServer((req, res) => {
		void middleware(req, res, () => {
			res.writeHead(404);
			res.end();
		});
	});
	t.after(async () => {
		server.closeAllConnections();
		await new Promise<void>((resolve) => server.close(() => resolve()));
	});
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	const call = (route: string, init?: RequestInit) =>
		fetch(`${origin}/__photo-editor/${route}`, init);
	const post = (body: unknown, extra: Record<string, string> = {}) => ({
		method: 'POST',
		headers: { Origin: origin, 'Content-Type': 'application/json', ...extra },
		body: JSON.stringify(body)
	});
	assert.equal((await call('library')).status, 200);
	for (const foreign of [
		'http://evil.test',
		'null',
		`${origin}/`,
		origin.replace('127.0.0.1', 'localhost')
	]) {
		assert.equal((await call('library', { headers: { Origin: foreign } })).status, 403);
		assert.equal((await call('empty', post({ slot: 1 }, { Origin: foreign }))).status, 403);
	}
	assert.equal((await call('assign', { method: 'POST', body: '{}' })).status, 403);
	assert.equal((await call('assign')).status, 405);
	assert.equal((await call('library', post({}))).status, 405);
	assert.equal((await call('rename-original', post({}))).status, 404);
	assert.equal((await call('assign', post(input, { 'Content-Type': 'text/plain' }))).status, 415);
	assert.equal((await call('assign', { ...post({}), body: '{' })).status, 400);
	assert.equal((await call('assign', post({ ...input, alt: 'x'.repeat(17000) }))).status, 413);
	assert.equal((await call('assign', post({ ...input, slot: 34 }))).status, 400);
	assert.equal((await call('assign', post(input))).status, 200);
	assert.equal(
		(await call(`thumbnail?id=${input.sourceId}`)).headers.get('content-type'),
		'image/webp'
	);
	assert.equal((await call('thumbnail?id=../escape')).status, 400);
	assert.equal((await call('empty', post({ slot: 1 }))).status, 200);
	assert.equal((await call('clear', post({ slot: 1 }))).status, 200);
	const raw = (host: string, requestOrigin?: string, method = 'GET', forwarded = false) =>
		new Promise<number>((resolve, reject) => {
			const req = request(
				origin + (method === 'POST' ? '/__photo-editor/clear' : '/__photo-editor/library'),
				{
					method,
					headers: {
						Host: host,
						...(requestOrigin === undefined ? {} : { Origin: requestOrigin }),
						'Content-Type': 'application/json',
						...(forwarded
							? { 'X-Forwarded-Host': new URL(origin).host, 'X-Forwarded-For': '127.0.0.1' }
							: {})
					}
				},
				(res) => {
					res.resume();
					resolve(res.statusCode!);
				}
			);
			req.on('error', reject);
			req.end(method === 'POST' ? '{"slot":1}' : undefined);
		});
	const localhost = `localhost:${new URL(origin).port}`;
	assert.equal(await raw(localhost, `http://${localhost}`, 'POST'), 200);
	assert.equal(await raw(localhost, undefined, 'POST'), 403);
	assert.equal(await raw(localhost, origin, 'POST'), 403);
	assert.equal(await raw('evil.test', undefined, 'GET', true), 403);
	assert.equal(await raw('localhost:1'), 403);
	let status = 0;
	await middleware(
		{
			url: '/__photo-editor/library',
			method: 'GET',
			headers: { host: new URL(origin).host },
			socket: { remoteAddress: '192.0.2.1' }
		} as IncomingMessage,
		{
			writeHead(value: number) {
				status = value;
			},
			end() {}
		} as unknown as ServerResponse,
		() => assert.fail('Must not fall through')
	);
	assert.equal(status, 403);
});

test('plugin is serve-only and has no production preview endpoint', () => {
	const plugin = photoEditorPlugin();
	assert.equal(plugin.apply, 'serve');
	assert.equal(plugin.configurePreviewServer, undefined);
});

test('placeholder renders numbered, assigned and empty states with stable ratio and dev-only controls', async (t) => {
	const { root } = await fixture(t, false);
	const context = new URL('../src/lib/photo-editor-context.ts', import.meta.url).href;
	const source = await readFile(
		new URL('../src/lib/components/PhotoPlaceholder.svelte', import.meta.url),
		'utf8'
	);
	const compileModule = async (source: string, filename: string) => {
		// Test the DEV branch separately from Vite's development instrumentation.
		const { js } = compile(source, { filename, generate: 'server' });
		const code = js.code.replace(/(['"])(svelte(?:\/[^'"]+)?)\1/g, (_, _quote, specifier) =>
			JSON.stringify(import.meta.resolve(specifier))
		);
		const target = path.join(root, filename + '.mjs');
		await writeFile(target, code);
		return pathToFileURL(target).href;
	};
	for (const dev of [false, true]) {
		const component = await compileModule(
			source
				.replace('$lib/photo-editor-context', context)
				.replaceAll('import.meta.env.DEV', String(dev)),
			`placeholder-${dev}`
		);
		const wrapper = await compileModule(
			`<script>
			import Photo from ${JSON.stringify(component)};
			import { providePhotoEditor } from ${JSON.stringify(context)};
			let { manifest, ratio } = $props();
			providePhotoEditor({ enabled: true, request: null, manifest });
		</script><Photo number={1} label="About portrait" aspectRatio={ratio} />`,
			`wrapper-${dev}`
		);
		const { default: Wrapper } = await import(wrapper);
		const html = (manifest: object, ratio?: string) =>
			render(Wrapper, { props: { manifest, ratio } }).body;
		const numbered = html({ version: 1, slots: {} });
		assert.match(numbered, /photo-number[^>]*>1</);
		assert.match(numbered, /aspect-ratio: 4 \/ 3/);
		assert.equal(numbered.includes('Choose photo'), dev);
		const assigned = html(
			{
				version: 1,
				slots: {
					'1': {
						src: '/images/slots/about-portrait.webp?v=abc',
						alt: 'A portrait',
						width: 400,
						height: 500
					}
				}
			},
			'4 / 5'
		);
		assert.match(assigned, /alt="A portrait"/);
		assert.match(assigned, /aspect-ratio: 4 \/ 5/);
		assert.doesNotMatch(assigned, /class="photo-number/);
		const empty = html({ version: 1, slots: {}, emptySlots: [1] });
		assert.doesNotMatch(empty, /<img|class="photo-number|class="photo-label/);
		assert.match(empty, /aspect-ratio: 4 \/ 3/);
		assert.equal(empty.includes('Edit empty slot'), dev);
	}
	assert.match(source, /min-width: 0/);
	assert.match(source, /object-fit: cover/);
});

// Adapted from good-times-htx's local authoring engine; originals are read-only.
import { constants } from 'node:fs';
import { lstat, mkdir, open, readdir, realpath, rename, unlink, link } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import sharp from 'sharp';
import type { Plugin } from 'vite';
import type {
	PublishedPhoto,
	PhotoAssignment,
	PhotoManifest,
	SourcePhoto
} from '../src/lib/photo-types.ts';
import { photoSlotNames } from '../src/lib/photo-slots.ts';

const originals = 'src/lib/assets/photos';
const slotOutput = 'static/images/slots';
const manifestPath = 'src/lib/photo-assignments.json';
const sourceIdPattern = /^[a-f0-9]{64}(?![\s\S])/;
const decodeOptions = { limitInputPixels: 50_000_000 };
const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex').slice(0, 16);
type Variant = 'primary' | 'real';
const filename = (slot: number, variant: Variant) =>
	`${photoSlotNames[slot]}${variant === 'real' ? '-real' : ''}`;
const canonicalSrc = (slot: number, data: Buffer, variant: Variant) =>
	`/images/slots/${filename(slot, variant)}.webp?v=${hash(data)}`;
const canonicalPath = (slot: number, variant: Variant) =>
	`${slotOutput}/${filename(slot, variant)}.webp`;
const variants: Variant[] = ['primary', 'real'];

class HttpError extends Error {
	status: number;
	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

function object(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function validSlot(value: unknown): value is number {
	return (
		typeof value === 'number' && Number.isInteger(value) && Object.hasOwn(photoSlotNames, value)
	);
}
function validWidth(value: unknown): value is number {
	return Number.isInteger(value) && Number(value) >= 320 && Number(value) <= 3840;
}
function validPublishedPhoto(
	value: unknown,
	slot: number,
	variant: Variant
): value is PublishedPhoto {
	return (
		object(value) &&
		typeof value.src === 'string' &&
		/^\/images\/slots\/[a-z0-9-]+\.webp\?v=[a-f0-9]{16}(?![\s\S])/.test(value.src) &&
		value.src.split('?')[0] === `/images/slots/${filename(slot, variant)}.webp` &&
		typeof value.alt === 'string' &&
		value.alt.length <= 500 &&
		Number.isInteger(value.width) &&
		Number(value.width) > 0 &&
		Number.isInteger(value.height) &&
		Number(value.height) > 0 &&
		typeof value.sourceId === 'string' &&
		sourceIdPattern.test(value.sourceId) &&
		value.filename === filename(slot, variant) &&
		validWidth(value.maxWidth)
	);
}
function validAssignment(value: unknown, slot: number): value is PhotoAssignment {
	return (
		validPublishedPhoto(value, slot, 'primary') &&
		(!Object.hasOwn(value, 'real') ||
			(validPublishedPhoto((value as PhotoAssignment).real, slot, 'real') &&
				!Object.hasOwn((value as PhotoAssignment).real!, 'real')))
	);
}

export function createPhotoEditor(
	projectRoot: string,
	warn: (message: string) => void = console.warn
) {
	const root = path.resolve(projectRoot);
	let queue: Promise<unknown> = Promise.resolve();
	type SourceIndex = Map<string, { relative: string; photo: SourcePhoto }>;
	let sourceIndex: SourceIndex | undefined;
	let sourceScan: Promise<SourceIndex> | undefined;
	let sourceIndexExpires = 0;
	const renderedCache = new Map<
		string,
		{ sourceHash: string; maxWidth: number; data: Buffer; width: number; height: number }
	>();

	// Check every component: a parent symlink is just as unsafe as a file symlink.
	async function safePath(relative: string, createDirectories = false): Promise<string> {
		if ((await realpath(root)) !== root) throw new Error('Project root must be canonical');
		const parts = relative.split('/');
		if (parts.some((part) => !part || part === '.' || part === '..' || part.includes('\\')))
			throw new Error('Unsafe path');
		let current = root;
		for (const [index, part] of parts.entries()) {
			current = path.join(current, part);
			const last = index === parts.length - 1;
			let stat;
			try {
				stat = await lstat(current);
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
				if (createDirectories && !last) {
					await mkdir(current).catch((error: NodeJS.ErrnoException) => {
						if (error.code !== 'EEXIST') throw error;
					});
					stat = await lstat(current);
				} else if (last) return current;
				else throw error;
			}
			if (stat.isSymbolicLink() || (!last && !stat.isDirectory())) throw new Error('Unsafe path');
			if ((await realpath(current)) !== current) throw new Error('Path escapes project');
		}
		return current;
	}
	async function read(relative: string) {
		const file = await open(await safePath(relative), constants.O_RDONLY | constants.O_NOFOLLOW);
		try {
			if (!(await file.stat()).isFile()) throw new Error('Expected a regular file');
			return await file.readFile();
		} finally {
			await file.close();
		}
	}
	async function manifest(): Promise<PhotoManifest> {
		const value: unknown = JSON.parse((await read(manifestPath)).toString('utf8'));
		if (
			!object(value) ||
			value.version !== 1 ||
			!object(value.slots) ||
			Object.entries(value.slots).some(
				([key, assignment]) =>
					!validSlot(Number(key)) ||
					String(Number(key)) !== key ||
					!validAssignment(assignment, Number(key))
			)
		) {
			throw new Error('Invalid photo manifest; repair it before saving');
		}
		const { emptySlots, slots } = value;
		if (
			emptySlots !== undefined &&
			(!Array.isArray(emptySlots) ||
				emptySlots.some((slot) => !validSlot(slot) || Object.hasOwn(slots, String(slot))) ||
				new Set(emptySlots).size !== emptySlots.length)
		)
			throw new Error('Invalid photo manifest; repair it before saving');
		return value as unknown as PhotoManifest;
	}
	async function enumerateSources(): Promise<SourceIndex> {
		const result: SourceIndex = new Map();
		async function visit(directory: string) {
			for (const entry of await readdir(await safePath(directory), { withFileTypes: true })) {
				const relative = `${directory}/${entry.name}`;
				try {
					await safePath(relative);
					if (entry.isDirectory()) {
						await visit(relative);
						continue;
					}
					if (
						!entry.isFile() ||
						!/\.(jpe?g|png|webp|gif|tiff?|avif|heic|heif|bmp)$/i.test(entry.name)
					)
						continue;
					const metadata = await sharp(await read(relative), decodeOptions).metadata();
					if (
						!metadata.width ||
						!metadata.height ||
						!['jpeg', 'png', 'webp', 'gif', 'tiff', 'avif', 'heif', 'bmp'].includes(metadata.format)
					)
						throw new Error('Unsupported raster image');
					const name = relative.slice(originals.length + 1);
					const id = createHash('sha256').update(name).digest('hex');
					const rotated = metadata.orientation && metadata.orientation >= 5;
					result.set(id, {
						relative,
						photo: {
							id,
							name,
							width: rotated ? metadata.height : metadata.width,
							height: rotated ? metadata.width : metadata.height,
							thumbnailUrl: `/__photo-editor/thumbnail?id=${id}`
						}
					});
				} catch (error) {
					warn(`Skipping photo ${relative}: ${String(error)}`);
				}
			}
		}
		await visit(originals);
		return result;
	}
	function sources(refresh = false): Promise<SourceIndex> {
		if (sourceScan) return sourceScan;
		if (!refresh && sourceIndex && Date.now() < sourceIndexExpires)
			return Promise.resolve(sourceIndex);
		sourceScan = enumerateSources()
			.then((index) => {
				sourceIndex = index;
				sourceIndexExpires = Date.now() + 5000;
				return index;
			})
			.finally(() => {
				sourceScan = undefined;
			});
		return sourceScan;
	}
	async function source(id: unknown) {
		if (typeof id !== 'string' || !sourceIdPattern.test(id))
			throw new HttpError(400, 'Invalid sourceId');
		const entry = (await sources()).get(id);
		if (!entry) throw new HttpError(404, 'Source photo not found');
		// Even cached entries must pass containment and O_NOFOLLOW again.
		try {
			return await read(entry.relative);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT')
				throw new HttpError(404, 'Source photo not found');
			throw error;
		}
	}
	function serialized<T>(operation: () => Promise<T>): Promise<T> {
		const next = queue.then(operation);
		queue = next.catch(() => {});
		return next;
	}
	async function persist(value: PhotoManifest) {
		if (value.emptySlots?.length === 0) delete value.emptySlots;
		const target = await safePath(manifestPath);
		const temporary = await safePath(`${manifestPath}.${randomUUID()}.tmp`);
		const file = await open(temporary, 'wx', 0o600);
		try {
			try {
				await file.writeFile(`${JSON.stringify(value, null, '\t')}\n`);
				await file.sync();
			} finally {
				await file.close();
			}
			await safePath(manifestPath);
			await rename(temporary, target);
		} finally {
			await unlink(temporary).catch(() => {});
		}
	}
	async function optionalRead(relative: string) {
		try {
			return await read(relative);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
			throw error;
		}
	}
	async function put(relative: string, data: Buffer, replace: boolean) {
		const target = await safePath(relative, true);
		const temporary = await safePath(`${relative}.${randomUUID()}.tmp`);
		const file = await open(temporary, 'wx', 0o644);
		try {
			try {
				await file.writeFile(data);
				await file.sync();
			} finally {
				await file.close();
			}
			await safePath(relative);
			if (replace) await rename(temporary, target);
			else await link(temporary, target); // Exclusive publication cannot clobber an unowned file.
		} finally {
			await unlink(temporary).catch(() => {});
		}
	}
	async function ownedOutput(
		slot: number,
		assignment: PublishedPhoto | undefined,
		variant: Variant
	) {
		const data = await optionalRead(canonicalPath(slot, variant));
		if (data && (!assignment || assignment.src !== canonicalSrc(slot, data, variant)))
			throw new HttpError(409, 'Slot output exists but is not owned by this assignment');
		return data;
	}
	async function removableOutput(
		previous: PublishedPhoto | undefined,
		slot: number,
		variant: Variant
	) {
		if (!previous) return;
		const relative = canonicalPath(slot, variant);
		try {
			const data = await optionalRead(relative);
			if (data && previous.src === canonicalSrc(slot, data, variant)) return data;
		} catch (error) {
			// A replacement symlink is not our export and must never be deleted.
			if (
				error instanceof Error &&
				['Unsafe path', 'Path escapes project'].includes(error.message)
			) {
				warn(`Leaving unowned output ${relative}: ${String(error)}`);
				return;
			}
			throw error;
		}
	}
	type OutputChange = { relative: string; before: Buffer | undefined; after: Buffer | undefined };
	async function publish(current: PhotoManifest, changes: OutputChange[]) {
		const applied: OutputChange[] = [];
		try {
			for (const change of changes) {
				if (
					(!change.before && !change.after) ||
					(change.before && change.after && change.before.equals(change.after))
				)
					continue;
				if (change.after) await put(change.relative, change.after, !!change.before);
				else await unlink(await safePath(change.relative));
				applied.push(change);
			}
			await persist(current);
		} catch (error) {
			const failures: unknown[] = [];
			for (const change of applied.reverse()) {
				try {
					if (change.before) await put(change.relative, change.before, !!change.after);
					else await unlink(await safePath(change.relative));
				} catch (rollbackError) {
					failures.push(rollbackError);
				}
			}
			if (failures.length)
				throw new AggregateError([error, ...failures], 'Photo publication and rollback failed');
			throw error;
		}
	}
	async function resetSlot(input: unknown, empty: boolean) {
		if (!object(input) || !validSlot(input.slot)) throw new HttpError(400, 'Invalid slot');
		const slot = input.slot;
		return serialized(async () => {
			const current = await manifest();
			const previous = current.slots[String(slot)];
			const changes: OutputChange[] = [];
			for (const variant of variants) {
				changes.push({
					relative: canonicalPath(slot, variant),
					before: await removableOutput(
						variant === 'primary' ? previous : previous?.real,
						slot,
						variant
					),
					after: undefined
				});
			}
			delete current.slots[String(slot)];
			if (empty) {
				current.emptySlots ??= [];
				if (!current.emptySlots.includes(slot)) current.emptySlots.push(slot);
			} else if (current.emptySlots)
				current.emptySlots = current.emptySlots.filter((id) => id !== slot);
			await publish(current, changes);
			for (const variant of variants) renderedCache.delete(`${slot}:${variant}`);
			return { manifest: current };
		});
	}
	return {
		async library() {
			return {
				images: [...(await sources(true)).values()]
					.map(({ photo }) => photo)
					.sort((a, b) => a.name.localeCompare(b.name)),
				manifest: await manifest()
			};
		},
		async thumbnail(id: unknown) {
			return sharp(await source(id), decodeOptions)
				.rotate()
				.resize({ width: 240, height: 240, fit: 'inside', withoutEnlargement: true })
				.webp({ quality: 70 })
				.toBuffer();
		},
		async assign(input: unknown) {
			if (
				!object(input) ||
				!validSlot(input.slot) ||
				!validWidth(input.maxWidth) ||
				typeof input.alt !== 'string' ||
				input.alt.length > 500 ||
				typeof input.sourceId !== 'string' ||
				!sourceIdPattern.test(input.sourceId) ||
				(Object.hasOwn(input, 'realSourceId') &&
					input.realSourceId !== null &&
					(typeof input.realSourceId !== 'string' || !sourceIdPattern.test(input.realSourceId)))
			)
				throw new HttpError(400, 'Invalid assignment');
			const { slot, maxWidth, alt, sourceId } = input;
			return serialized(async () => {
				const current = await manifest();
				const previous = current.slots[String(slot)];
				// Preflight both paths, then finish all decoding before publishing either export.
				const oldData = new Map<Variant, Buffer | undefined>();
				for (const variant of variants)
					oldData.set(
						variant,
						await ownedOutput(slot, variant === 'primary' ? previous : previous?.real, variant)
					);
				const changes: OutputChange[] = [];
				const cacheUpdates: typeof renderedCache = new Map();
				let assignment: PhotoAssignment | undefined;
				for (const variant of variants) {
					const id = variant === 'primary' ? sourceId : input.realSourceId;
					if (variant === 'real' && !Object.hasOwn(input, 'realSourceId')) {
						if (previous?.real) assignment!.real = previous.real;
						continue;
					}
					const relative = canonicalPath(slot, variant);
					const before = oldData.get(variant);
					if (id === null) {
						changes.push({ relative, before, after: undefined });
						continue;
					}
					const sourceData = await source(id);
					const sourceHash = createHash('sha256').update(sourceData).digest('hex');
					const key = `${slot}:${variant}`;
					const cached = renderedCache.get(key);
					const { data, info } =
						cached &&
						cached.sourceHash === sourceHash &&
						cached.maxWidth === maxWidth &&
						before?.equals(cached.data)
							? { data: cached.data, info: { width: cached.width, height: cached.height } }
							: await sharp(sourceData, decodeOptions)
									.rotate()
									.resize({ width: maxWidth, withoutEnlargement: true })
									.webp({ quality: 82 })
									.toBuffer({ resolveWithObject: true });
					const photo: PublishedPhoto = {
						src: canonicalSrc(slot, data, variant),
						alt,
						width: info.width,
						height: info.height,
						sourceId: id as string,
						filename: filename(slot, variant),
						maxWidth
					};
					if (variant === 'primary') assignment = photo;
					else assignment!.real = photo;
					changes.push({ relative, before, after: data });
					cacheUpdates.set(key, {
						sourceHash,
						maxWidth,
						data,
						width: info.width,
						height: info.height
					});
				}
				current.slots[String(slot)] = assignment!;
				if (current.emptySlots) current.emptySlots = current.emptySlots.filter((id) => id !== slot);
				await publish(current, changes);
				if (input.realSourceId === null) renderedCache.delete(`${slot}:real`);
				for (const [key, value] of cacheUpdates) renderedCache.set(key, value);
				return { manifest: current };
			});
		},
		async clear(input: unknown) {
			return resetSlot(input, false);
		},
		async empty(input: unknown) {
			return resetSlot(input, true);
		}
	};
}

export function createPhotoEditorMiddleware(
	editor: ReturnType<typeof createPhotoEditor>,
	localOrigin: () => string
) {
	return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
		if (!req.url?.split('?')[0].startsWith('/__photo-editor/')) return next();
		function json(status: number, value: unknown) {
			res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
			res.end(JSON.stringify(value));
		}
		try {
			const trusted = new URL(localOrigin());
			const port = trusted.port || '80';
			const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
			const origin = `http://${req.headers.host}`;
			const remote = req.socket.remoteAddress;
			if (
				!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote ?? '') ||
				!hosts.includes(req.headers.host ?? '') ||
				(req.headers.origin !== undefined && req.headers.origin !== origin) ||
				(req.method === 'POST' && req.headers.origin !== origin)
			)
				throw new HttpError(403, 'Local same-origin requests only');
			const url = new URL(req.url, origin);
			const route = url.pathname;
			const method =
				route === '/__photo-editor/library' || route === '/__photo-editor/thumbnail'
					? 'GET'
					: route === '/__photo-editor/assign' ||
						  route === '/__photo-editor/clear' ||
						  route === '/__photo-editor/empty'
						? 'POST'
						: undefined;
			if (!method) throw new HttpError(404, 'Unknown photo editor endpoint');
			if (req.method !== method) throw new HttpError(405, 'Method not allowed');
			if (method === 'GET') {
				if (route.endsWith('/library')) return json(200, await editor.library());
				const data = await editor.thumbnail(url.searchParams.get('id'));
				res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store' });
				res.end(data);
				return;
			}
			if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
				throw new HttpError(415, 'Expected application/json');
			const chunks: Buffer[] = [];
			let size = 0;
			for await (const chunk of req.iterator({ destroyOnReturn: false })) {
				size += Buffer.byteLength(chunk);
				if (size > 16 * 1024) {
					req.resume();
					throw new HttpError(413, 'Request body exceeds 16 KiB');
				}
				chunks.push(Buffer.from(chunk));
			}
			let input: unknown;
			try {
				input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
			} catch {
				throw new HttpError(400, 'Invalid JSON');
			}
			json(
				200,
				route.endsWith('/assign')
					? await editor.assign(input)
					: route.endsWith('/empty')
						? await editor.empty(input)
						: await editor.clear(input)
			);
		} catch (error) {
			json(error instanceof HttpError ? error.status : 500, {
				error: error instanceof Error ? error.message : 'Photo editor failed'
			});
		}
	};
}

export function photoEditorPlugin(): Plugin {
	return {
		name: 'local-photo-editor',
		apply: 'serve',
		configureServer(server) {
			const editor = createPhotoEditor(server.config.root, (message) =>
				server.config.logger.warn(message)
			);
			server.middlewares.use(
				createPhotoEditorMiddleware(editor, () => {
					const address = server.httpServer?.address() as AddressInfo | null;
					if (!address || address.address !== '127.0.0.1' || server.config.server.https)
						throw new Error('Photo editor requires HTTP on 127.0.0.1');
					return `http://127.0.0.1:${address.port}`;
				})
			);
		}
	};
}

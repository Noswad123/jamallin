import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const build = new URL('../build/', import.meta.url);

// FastAPI's StaticFiles(html=True) serves directory indexes, not extensionless
// aliases for *.html. Test the actual build rather than the Vite preview server.
for (const route of ['', 'projects', 'about', 'lists', 'lore/arcana']) {
	test(`static host can resolve /${route} through an index.html`, async () => {
		const index = new URL(route ? `${route}/index.html` : 'index.html', build);
		const html = await readFile(index, 'utf8');
		assert.match(html, /<!doctype html>/i, fileURLToPath(index));
	});
}

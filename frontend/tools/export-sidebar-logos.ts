// Run from frontend/: node --experimental-strip-types tools/export-sidebar-logos.ts
// Originals stay in the local-only library; only the small exports ship with Vite.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const assetRoot = new URL('../src/lib/assets/', import.meta.url);
const colors = ['orange', 'blue'] as const;
const prepared: { color: (typeof colors)[number]; data: Buffer; width: number; height: number }[] = [];
let left = Infinity;
let top = Infinity;
let right = -1;
let bottom = -1;

for (const color of colors) {
	const { data, info } = await sharp(
		fileURLToPath(new URL(`photos/${color}-logo.png`, assetRoot)),
		{ limitInputPixels: 50_000_000 }
	)
		.rotate()
		.toColourspace('srgb')
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	if (prepared.length && (info.width !== prepared[0].width || info.height !== prepared[0].height))
		throw new Error('The two logo originals must share a canvas size for an aligned swap.');
	for (let y = 0; y < info.height; y++) {
		for (let x = 0; x < info.width; x++) {
			const offset = (y * info.width + x) * 4;
			const r = data[offset];
			const g = data[offset + 1];
			const b = data[offset + 2];
			// The supplied marks are saturated; their photographic gray backdrop is not.
			// Feather the boundary rather than leaving an opaque gray rectangle.
			const coverage = Math.max(0, Math.min(1, (Math.max(r, g, b) - Math.min(r, g, b) - 24) / 48));
			data[offset + 3] = Math.round(data[offset + 3] * coverage);
			if (data[offset + 3] > 128) {
				left = Math.min(left, x);
				top = Math.min(top, y);
				right = Math.max(right, x);
				bottom = Math.max(bottom, y);
			}
		}
	}
	prepared.push({ color, data, width: info.width, height: info.height });
}

if (right < 0) throw new Error('No colored logo pixels found.');
const padding = 16;
left = Math.max(0, left - padding);
top = Math.max(0, top - padding);
right = Math.min(prepared[0].width - 1, right + padding);
bottom = Math.min(prepared[0].height - 1, bottom + padding);

for (const { color, data, width, height } of prepared) {
	const output = fileURLToPath(new URL(`${color}-logo.webp`, assetRoot));
	await sharp(data, { raw: { width, height, channels: 4 } })
		.extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
		.resize(256, 160, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
		.webp({ lossless: true })
		.toFile(output);
	console.log(`Exported ${color} sidebar logo: ${output}`);
}

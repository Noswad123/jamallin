import savedPhotos from './photo-assignments.json';
import type { PhotoManifest } from './photo-types';

export let photoManifest = savedPhotos as PhotoManifest;
const listeners = new Set<(manifest: PhotoManifest) => void>();

export function subscribeToPhotoChanges(listener: (manifest: PhotoManifest) => void) {
	if (!import.meta.env.DEV) return () => {};
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

// Accept JSON updates without replacing the root layout and closing its editor.
if (import.meta.hot) {
	import.meta.hot.accept('./photo-assignments.json', (updated) => {
		if (!updated) return;
		photoManifest = updated.default as PhotoManifest;
		for (const listener of listeners) listener(photoManifest);
	});
}

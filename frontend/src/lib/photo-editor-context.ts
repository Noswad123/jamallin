import { getContext, setContext } from 'svelte';
import type { PhotoManifest } from './photo-types';

export interface PhotoEditorState {
	enabled: boolean;
	request: { slot: number; label: string } | null;
	manifest: PhotoManifest;
}

const key = Symbol('photo-editor');

export function providePhotoEditor(state: PhotoEditorState) {
	setContext(key, state);
}

export function usePhotoEditor(): PhotoEditorState {
	return getContext(key);
}

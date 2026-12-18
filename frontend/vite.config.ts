import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { photoEditorPlugin } from './tools/photo-editor';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit(), photoEditorPlugin()],
	server: { host: '127.0.0.1' }
});

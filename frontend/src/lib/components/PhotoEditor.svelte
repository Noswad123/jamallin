<script lang="ts">
	import { untrack } from 'svelte';
	import { usePhotoEditor } from '$lib/photo-editor-context';
	import { photoSlotNames } from '$lib/photo-slots';
	import type { PhotoLibrary, PhotoManifest, SourcePhoto } from '$lib/photo-types';

	const editor = usePhotoEditor();
	let dialog: HTMLDialogElement;
	let images = $state<SourcePhoto[]>([]);
	let selectedId = $state('');
	let realSelectedId = $state('');
	let selectionTarget = $state<'cyber' | 'real'>('cyber');
	let maxWidth = $state(1600);
	let alt = $state('');
	let search = $state('');
	let loading = $state(false);
	let saving = $state(false);
	let error = $state('');
	let notice = $state('');
	let loadVersion = 0;
	let selected = $derived(images.find((image) => image.id === selectedId));
	let realSelected = $derived(images.find((image) => image.id === realSelectedId));
	let missingReal = $derived(!!realSelectedId && !realSelected);
	let slotName = $derived(editor.request ? photoSlotNames[editor.request.slot] : '');
	let slotEmpty = $derived(
		editor.request ? (editor.manifest.emptySlots?.includes(editor.request.slot) ?? false) : false
	);
	let filtered = $derived(
		images.filter((image) => image.name.toLowerCase().includes(search.toLowerCase()))
	);
	let outputWidth = $derived(selected ? Math.min(selected.width, maxWidth || 1600) : 0);
	let outputHeight = $derived(
		selected ? Math.round((selected.height * outputWidth) / selected.width) : 0
	);
	let valid = $derived(
		!!selected && !missingReal && Number.isInteger(maxWidth) && maxWidth >= 320 && maxWidth <= 3840
	);

	$effect(() => {
		const request = editor.request;
		const modal = dialog;
		if (!modal) return;
		untrack(() => {
			if (request) {
				void load(request.slot, request.label);
				if (!modal.open) modal.showModal();
			} else if (modal.open) modal.close();
		});
	});

	async function jsonRequest<T>(url: string, body?: object): Promise<T> {
		const response = await fetch(
			`/__photo-editor/${url}`,
			body
				? {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify(body)
					}
				: undefined
		);
		const data = await response.json();
		if (!response.ok)
			throw new Error(data.error || 'The photo editor could not complete that request.');
		return data as T;
	}
	async function load(slot: number, label: string) {
		const version = ++loadVersion;
		loading = true;
		error = '';
		search = '';
		selectedId = '';
		realSelectedId = '';
		selectionTarget = 'cyber';
		try {
			const data = await jsonRequest<PhotoLibrary>('library');
			if (version !== loadVersion) return;
			images = data.images;
			editor.manifest = data.manifest;
			const current = data.manifest.slots[String(slot)];
			selectedId = current?.sourceId ?? '';
			realSelectedId = current?.real?.sourceId ?? '';
			maxWidth = current?.maxWidth ?? 1600;
			alt = current?.alt ?? label;
		} catch (cause) {
			if (version === loadVersion)
				error = cause instanceof Error ? cause.message : 'Could not load photos.';
		} finally {
			if (version === loadVersion) loading = false;
		}
	}
	function close() {
		if (saving) return;
		loadVersion++;
		editor.request = null;
	}
	async function save(action: 'assign' | 'clear' | 'empty' = 'assign') {
		const slot = editor.request?.slot;
		if (!slot || loading || saving || (action === 'assign' && !valid)) return;
		saving = true;
		error = '';
		try {
			const data = await jsonRequest<{ manifest: PhotoManifest }>(
				action,
				action !== 'assign'
					? { slot }
					: {
							slot,
							sourceId: selectedId,
							realSourceId: realSelectedId || null,
							maxWidth,
							alt
						}
			);
			editor.manifest = data.manifest;
			notice =
				action === 'empty'
					? `Photo #${slot} set empty. Layout space and original kept.`
					: action === 'clear'
						? `Photo #${slot} cleared. Numbered placeholder restored; original kept.`
						: `Photo #${slot} saved to the project.`;
			editor.request = null;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Could not save the photo.';
		} finally {
			saving = false;
		}
	}
</script>

<aside class="photo-toolbar" aria-label="Local photo editor">
	<button
		type="button"
		aria-pressed={editor.enabled}
		onclick={() => {
			editor.enabled = !editor.enabled;
			notice = '';
		}}
	>
		Photo mode: {editor.enabled ? 'ON' : 'OFF'}
	</button>
	<span>{editor.enabled ? 'Use a photo button to choose an image.' : 'Local editing only'}</span>
	{#if notice}<span class="notice" role="status">{notice}</span>{/if}
</aside>

<dialog
	bind:this={dialog}
	class="photo-dialog"
	aria-labelledby="photo-editor-title"
	onclose={close}
	oncancel={(event) => {
		event.preventDefault();
		close();
	}}
>
	<header class="editor-header">
		<div>
			<p class="editor-kicker">Local photo editor</p>
			<h2 id="photo-editor-title">Photo #{editor.request?.slot}: {editor.request?.label}</h2>
		</div>
		<button
			type="button"
			class="quiet"
			onclick={close}
			disabled={saving}
			aria-label="Close photo editor">Close</button
		>
	</header>
	<p class="editor-help">
		Choose a default/cyber photo and optionally a real photo shown on hover. Both use the same
		maximum width and scene description. Saving never modifies your originals.
	</p>
	{#if error}<p class="editor-error" role="alert">{error}</p>{/if}
	{#if loading}
		<p role="status">Loading the local photo library...</p>
	{:else}
		<div class="editor-body">
			<section class="library" aria-label="Choose a source photo">
				<fieldset class="selection-target" disabled={saving}>
					<legend>Choose library selection target</legend>
					<label>
						<input
							type="radio"
							name="photo-selection-target"
							bind:group={selectionTarget}
							value="cyber"
						/>
						Default / cyber
					</label>
					<label>
						<input
							type="radio"
							name="photo-selection-target"
							bind:group={selectionTarget}
							value="real"
						/>
						Real (optional, on hover)
					</label>
				</fieldset>
				<label for="photo-search">Find a photo ({images.length} originals)</label>
				<input
					id="photo-search"
					type="search"
					bind:value={search}
					placeholder="Search filenames"
					disabled={saving}
				/>
				<div class="photo-library">
					{#each filtered as image (image.id)}
						<button
							type="button"
							class="source-photo"
							class:selected={image.id ===
								(selectionTarget === 'cyber' ? selectedId : realSelectedId)}
							aria-pressed={image.id ===
								(selectionTarget === 'cyber' ? selectedId : realSelectedId)}
							onclick={() => {
								if (selectionTarget === 'cyber') selectedId = image.id;
								else realSelectedId = image.id;
							}}
							disabled={saving}
						>
							<img src={image.thumbnailUrl} alt="" loading="lazy" width="160" height="120" />
							<span>{image.name}</span>
							<small>{image.width} &times; {image.height}</small>
						</button>
					{:else}
						<p>
							{images.length
								? 'No filenames match your search.'
								: 'No supported photos found in src/lib/assets/photos/.'}
						</p>
					{/each}
				</div>
			</section>
			<form
				class="photo-settings"
				onsubmit={(event) => {
					event.preventDefault();
					void save();
				}}
			>
				{#if slotEmpty}<p class="shared-note">
						This slot is empty. Choose a photo or restore its numbered placeholder below.
					</p>{/if}
				<h3>Default / cyber photo</h3>
				{#if selected}
					<img class="selected-preview" src={selected.thumbnailUrl} alt="" />
					<p class="source-name">
						{selected.name} &middot; {selected.width} &times; {selected.height}
					</p>
				{:else}<p>Select a photo from the library to preview and assign it.</p>{/if}
				<h3>Real photo (optional, on hover)</h3>
				{#if realSelected}
					<img class="selected-preview" src={realSelected.thumbnailUrl} alt="" />
					<p class="source-name">
						{realSelected.name} &middot; {realSelected.width} &times; {realSelected.height}
					</p>
				{:else if missingReal}
					<p class="editor-error" role="alert">
						The saved real source ({realSelectedId}) is unavailable in the local library. Select the
						Real target and choose a replacement, or remove the real photo before saving.
					</p>
				{:else}
					<p>No real photo selected. The default/cyber photo will remain visible on hover.</p>
				{/if}
				{#if realSelectedId}
					<button
						type="button"
						class="quiet"
						disabled={saving}
						onclick={() => (realSelectedId = '')}>Remove real photo</button
					>
				{/if}
				<label for="slot-filename">Default / cyber output (fixed by placement)</label>
				<input id="slot-filename" value={`/images/slots/${slotName}.webp`} readonly />
				{#if realSelectedId}
					<label for="real-slot-filename">Real output (on hover)</label>
					<input id="real-slot-filename" value={`/images/slots/${slotName}-real.webp`} readonly />
				{/if}
				<small>Repeated saves replace this slot's export, not your original.</small>
				<label for="photo-width">Maximum width for both variants (pixels)</label>
				<input
					id="photo-width"
					type="number"
					bind:value={maxWidth}
					min="320"
					max="3840"
					step="1"
					required
					disabled={saving}
				/>
				<small
					>Proportions are preserved; small originals are never enlarged. The page cover-crops the
					display to fit its box.</small
				>
				{#if selected}<p class="output-size">
						Default / cyber output: {outputWidth} &times; {outputHeight} px &middot; WebP
					</p>{/if}
				<label for="photo-alt">Shared scene description (alt text)</label>
				<textarea id="photo-alt" bind:value={alt} maxlength="500" rows="3" disabled={saving}
				></textarea>
				<small
					>Describe the scene shared by both variants once for screen readers, not the hover effect.
					Leave blank only for a decorative image.</small
				>
				<div class="save-actions">
					<button type="submit" disabled={!valid || saving}
						>{saving ? 'Saving...' : 'Save to this slot'}</button
					>
					<button
						type="button"
						class="quiet"
						disabled={saving || slotEmpty}
						onclick={() => save('empty')}>Set slot empty</button
					>
					{#if editor.request && (editor.manifest.slots[String(editor.request.slot)] || slotEmpty)}
						<button type="button" class="quiet" disabled={saving} onclick={() => save('clear')}
							>Restore placeholder</button
						>
					{/if}
				</div>
				<small
					>Empty slots keep their layout space without an image, number, label or placeholder
					styling. They remain editable in Photo mode.</small
				>
				<small
					>Saved to project files, not just this browser. Publish the generated images and
					assignment file with the site.</small
				>
			</form>
		</div>
	{/if}
</dialog>

<style>
	.photo-toolbar {
		position: fixed;
		bottom: 1rem;
		left: 1rem;
		z-index: 50;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.8rem;
		max-width: min(36rem, calc(100vw - 2rem));
		padding: 0.65rem;
		border: 1px solid var(--border-hot);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		color: var(--text-main);
		box-shadow: var(--panel-shadow);
		font-size: 0.75rem;
	}
	button {
		min-height: 2.75rem;
		padding: 0.55rem 0.8rem;
		border: 1px solid var(--border-hot);
		border-radius: var(--radius-sm);
		background: var(--primary);
		color: var(--bg-body);
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.notice {
		flex-basis: 100%;
		color: var(--primary);
	}
	.photo-dialog {
		box-sizing: border-box;
		width: min(76rem, calc(100vw - 2rem));
		max-height: 90vh;
		margin: auto;
		padding: clamp(1rem, 3vw, 2rem);
		border: 1px solid var(--border-hot);
		border-radius: var(--radius-md);
		background: var(--bg-surface);
		color: var(--text-main);
		overflow: auto;
	}
	.photo-dialog::backdrop {
		background: #000b;
	}
	.editor-header {
		display: flex;
		justify-content: space-between;
		align-items: start;
		gap: 1rem;
	}
	.editor-header h2 {
		font-size: clamp(1.3rem, 3vw, 2rem);
		line-height: 1.2;
	}
	.editor-kicker {
		margin: 0 0 0.4rem;
		color: var(--primary);
		font-size: 0.7rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.12em;
	}
	.editor-help,
	.shared-note {
		font-size: 0.85rem;
	}
	.shared-note {
		padding: 0.7rem;
		background: var(--bg-overlay);
		border-left: 3px solid var(--secondary);
	}
	.editor-error {
		padding: 0.75rem;
		border: 1px solid var(--danger);
		color: var(--danger);
		font-size: 0.9rem;
	}
	.editor-body {
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) minmax(16rem, 1fr);
		gap: 1.5rem;
	}
	.library,
	.photo-settings {
		min-width: 0;
	}
	.selection-target {
		margin: 0;
		padding: 0.7rem;
		border: 1px solid var(--border-dim);
		border-radius: var(--radius-sm);
		font-size: 0.8rem;
	}
	.selection-target label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0.4rem 0;
		min-height: 2.75rem;
	}
	.selection-target input {
		width: auto;
	}
	label {
		display: block;
		margin: 0.9rem 0 0.4rem;
		font-size: 0.8rem;
		font-weight: 700;
	}
	input,
	textarea {
		box-sizing: border-box;
		width: 100%;
		padding: 0.7rem;
		border: 1px solid var(--border-dim);
		border-radius: var(--radius-sm);
		font: inherit;
		font-size: 0.9rem;
		background: var(--bg-body);
		color: var(--text-main);
	}
	.photo-library {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
		gap: 0.7rem;
		max-height: 55vh;
		overflow-y: auto;
		margin-top: 0.8rem;
		padding: 0.25rem;
	}
	.source-photo {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.4rem;
		min-width: 0;
		padding: 0.4rem;
		border: 2px solid var(--border-dim);
		background: var(--bg-body);
		color: var(--text-main);
		font-size: 0.7rem;
		font-weight: 500;
		text-align: left;
	}
	.source-photo:hover,
	.source-photo.selected {
		border-color: var(--secondary);
		background: var(--bg-overlay);
	}
	.source-photo img {
		width: 100%;
		height: 7rem;
		object-fit: contain;
		background: var(--bg-overlay);
	}
	.source-photo span,
	.source-name {
		overflow-wrap: anywhere;
	}
	.source-photo small {
		font-size: 0.65rem;
	}
	.selected-preview {
		width: 100%;
		max-height: 12rem;
		object-fit: contain;
		background: var(--bg-body);
	}
	.source-name {
		font-size: 0.75rem;
	}
	.photo-settings small {
		display: block;
		margin-top: 0.4rem;
		font-size: 0.72rem;
		line-height: 1.5;
		color: var(--text-muted);
	}
	.output-size {
		font-size: 0.8rem;
		font-weight: 700;
	}
	input[readonly] {
		background: var(--bg-overlay);
		font-size: 0.75rem;
	}
	.save-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin: 1rem 0;
	}
	.photo-dialog button {
		font-size: 0.75rem;
	}
	button.quiet {
		background: transparent;
		color: var(--text-main);
	}
	button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	:focus-visible {
		outline: 3px solid var(--secondary);
		outline-offset: 3px;
	}
	@media (max-width: 760px) {
		.editor-body {
			grid-template-columns: minmax(0, 1fr);
		}
		.photo-library {
			max-height: 30vh;
		}
		.photo-toolbar {
			bottom: 0.5rem;
			left: 0.5rem;
		}
	}
</style>

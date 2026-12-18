<script lang="ts">
	import { usePhotoEditor } from '$lib/photo-editor-context';
	const editor = usePhotoEditor();
	let {
		number,
		label,
		aspectRatio = '4 / 3'
	}: {
		number: number;
		label: string;
		aspectRatio?: string;
	} = $props();
	let assignment = $derived(editor.manifest.slots[String(number)]);
	let empty = $derived(editor.manifest.emptySlots?.includes(number) ?? false);
</script>

<div
	class="photo-placeholder"
	class:assigned={!!assignment}
	class:empty
	style:aspect-ratio={aspectRatio}
	data-photo-slot={number}
>
	{#if assignment}
		<img
			src={assignment.src}
			alt={assignment.alt}
			width={assignment.width}
			height={assignment.height}
			loading="lazy"
		/>
	{:else if !empty}
		<span class="photo-number">{number}</span>
		<span class="photo-label">{label}</span>
	{/if}
	{#if import.meta.env.DEV && editor.enabled}
		<button
			type="button"
			class="edit-photo"
			aria-label={`${assignment || empty ? 'Edit' : 'Choose'} photo ${number}: ${label}`}
			onclick={() => {
				editor.request = { slot: number, label };
			}}
		>
			{#if empty}Edit empty slot{:else}#{number} &middot; {assignment
					? 'Edit photo'
					: 'Choose photo'}{/if}
		</button>
	{/if}
</div>

<style>
	.photo-placeholder {
		position: relative;
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 0.65rem;
		box-sizing: border-box;
		width: 100%;
		min-width: 0;
		padding: 1rem;
		border: 1px dashed var(--border-hot);
		border-radius: var(--radius-md);
		background: var(--surface-panel-cold);
		color: var(--primary);
		text-align: center;
	}
	.assigned,
	.empty {
		padding: 0;
		border: 0;
	}
	.assigned {
		overflow: hidden;
	}
	.assigned img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		border-radius: inherit;
	}
	.empty {
		background: transparent;
	}
	.photo-number {
		font-size: clamp(2.5rem, 6vw, 5rem);
		font-weight: 900;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.photo-label {
		max-width: 24ch;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		line-height: 1.5;
		text-transform: uppercase;
	}
	.edit-photo {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		z-index: 3;
		min-height: 2.75rem;
		padding: 0.55rem 0.8rem;
		border: 1px solid var(--primary);
		border-radius: var(--radius-sm);
		background: var(--bg-body);
		color: var(--text-main);
		cursor: pointer;
	}
	.edit-photo:focus-visible {
		outline: 3px solid var(--secondary);
		outline-offset: 3px;
	}
</style>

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
	let loadedRealSrc = $state('');
	let hovering = $state(false);
	let keyboardFocus = $state(false);
	let chosenView = $state<boolean | null>(null);
	let realReady = $derived(!!assignment?.real && loadedRealSrc === assignment.real.src);
	let showingReal = $derived(realReady && (chosenView ?? (hovering || keyboardFocus)));

	$effect(() => {
		// A new assignment must start on its default image, not inherit the last preview.
		assignment?.src;
		assignment?.real?.src;
		hovering = false;
		keyboardFocus = false;
		chosenView = null;
	});
</script>

<div
	class="photo-placeholder"
	class:assigned={!!assignment}
	class:empty
	class:showing-real={showingReal}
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
		{#if assignment.real}
			{@const real = assignment.real}
			{#key real.src}
				<img
					class="real-photo"
					src={real.src}
					alt=""
					aria-hidden="true"
					width={real.width}
					height={real.height}
					loading="lazy"
					onload={() => {
						loadedRealSrc = real.src;
					}}
					onerror={() => {
						if (loadedRealSrc === real.src) loadedRealSrc = '';
					}}
				/>
			{/key}
			<button
				type="button"
				class="photo-reveal"
				aria-label={`Original photo: ${assignment.alt || label}`}
				aria-pressed={showingReal}
				aria-describedby={`photo-reveal-help-${number}`}
				aria-disabled={!realReady}
				onpointerenter={(event) => {
					if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
						hovering = true;
						chosenView = null;
					}
				}}
				onpointerleave={(event) => {
					if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
						hovering = false;
						chosenView = null;
					}
				}}
				onfocus={(event) => {
					keyboardFocus = event.currentTarget.matches(':focus-visible');
				}}
				onblur={() => {
					keyboardFocus = false;
					chosenView = null;
				}}
				onclick={(event) => {
					// Mouse hover is always a preview; touch and keyboard can toggle it.
					if (realReady && (event.detail === 0 || !hovering)) chosenView = !showingReal;
				}}
				onkeydown={(event) => {
					if (event.key === 'Escape') {
						chosenView = false;
						event.preventDefault();
					}
				}}
			></button>
			<span id={`photo-reveal-help-${number}`} class="reveal-help">
				Hover or focus to preview the original. Tap or press to switch versions. Escape returns to
				cyber.
			</span>
		{/if}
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
	.assigned .real-photo {
		opacity: 0;
		pointer-events: none;
		transition: opacity 220ms ease;
	}
	.showing-real .real-photo {
		opacity: 1;
	}
	.photo-reveal {
		position: absolute;
		inset: 0;
		z-index: 1;
		width: 100%;
		height: 100%;
		padding: 0;
		border: 0;
		border-radius: inherit;
		background: transparent;
		color: white;
		font: inherit;
		cursor: pointer;
	}
	.photo-reveal[aria-disabled='true'] {
		cursor: default;
	}
	.photo-reveal:focus-visible {
		outline: 3px solid var(--secondary);
		outline-offset: -4px;
	}
	.reveal-help {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.assigned .real-photo {
			transition: none;
		}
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

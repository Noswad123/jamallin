<script lang="ts">
  import { onMount, type Snippet } from 'svelte';

  let {
    prompt,
    href,
    children,
    id,
    ariaLabel,
    controls,
    expanded,
    onclick
  }: {
    prompt: string;
    href?: string;
    children: Snippet;
    id?: string;
    ariaLabel?: string;
    controls?: string;
    expanded?: boolean;
    onclick?: (event: MouseEvent) => void;
  } = $props();

  const instanceId = $props.id();
  const tooltipId = `${instanceId}-prompt`;
  let trigger = $state<HTMLAnchorElement | HTMLButtonElement>();
  let preview: HTMLSpanElement;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let suppressed = false;

  function clearCloseTimer() {
    clearTimeout(closeTimer);
    closeTimer = undefined;
  }

  function close() {
    clearCloseTimer();
    if (typeof preview?.hidePopover === 'function' && preview.matches(':popover-open')) {
      preview.hidePopover();
    }
  }

  function dismiss() {
    suppressed = true;
    close();
  }

  // Parent-owned disclosures can return focus without reopening their invitation.
  export function focusWithoutPreview() {
    dismiss();
    trigger?.focus({ preventScroll: true });
  }

  function show() {
    clearCloseTimer();
    if (!trigger || expanded || suppressed || typeof preview?.showPopover !== 'function') return;

    preview.showPopover();
    // Top-layer coordinates are viewport-relative, even inside transformed cards.
    const padding = 12;
    const gap = 6;
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    preview.style.maxWidth = `min(28ch, ${Math.max(0, width - padding * 2)}px)`;
    preview.style.maxHeight = `${Math.max(0, height - padding * 2)}px`;
    const anchor = trigger.getBoundingClientRect();
    const box = preview.getBoundingClientRect();
    const below = anchor.bottom + gap;
    const top = below + box.height <= height - padding
      ? below
      : anchor.top - gap - box.height;
    preview.style.left = `${Math.max(padding, Math.min(anchor.left, width - padding - box.width))}px`;
    preview.style.top = `${Math.max(padding, Math.min(top, height - padding - box.height))}px`;
  }

  function enter(event: PointerEvent) {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    suppressed = false;
    show();
  }

  function leave() {
    clearCloseTimer();
    // Allow crossing the small gap without losing a hoverable preview.
    closeTimer = setTimeout(() => {
      if (!trigger?.matches(':focus-visible')) close();
    }, 180);
  }

  function focus() {
    if (trigger?.matches(':focus-visible')) show();
  }

  function blur() {
    close();
    suppressed = false;
  }

  function activate(event: MouseEvent) {
    dismiss();
    onclick?.(event);
  }

  $effect(() => {
    if (expanded) dismiss();
  });

  onMount(() => {
    const dismissPreview = () => {
      if (typeof preview.showPopover === 'function' && preview.matches(':popover-open')) dismiss();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissPreview();
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('scroll', dismissPreview, true);
    window.addEventListener('resize', dismissPreview);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('scroll', dismissPreview, true);
      window.removeEventListener('resize', dismissPreview);
      close();
    };
  });
</script>

{#if href !== undefined}
  <a
    bind:this={trigger}
    class="invitation"
    {id}
    {href}
    aria-label={ariaLabel}
    aria-describedby={tooltipId}
    onpointerenter={enter}
    onpointerleave={leave}
    onpointerdown={dismiss}
    onfocus={focus}
    onblur={blur}
    onclick={activate}
    onauxclick={dismiss}
  >{@render children()}</a>
{:else}
  <button
    bind:this={trigger}
    class="invitation"
    type="button"
    {id}
    aria-label={ariaLabel}
    aria-describedby={tooltipId}
    aria-controls={controls}
    aria-expanded={expanded}
    onpointerenter={enter}
    onpointerleave={leave}
    onpointerdown={dismiss}
    onfocus={focus}
    onblur={blur}
    onclick={activate}
  >{@render children()}</button>
{/if}<span
  bind:this={preview}
  id={tooltipId}
  class="invitation-preview"
  role="tooltip"
  popover="manual"
  onpointerenter={clearCloseTimer}
  onpointerleave={leave}
>{prompt}</span>

<style>
  .invitation {
    display: inline;
    padding: 0;
    margin: 0;
    border: 0;
    border-radius: 0;
    background: none;
    box-shadow: none;
    color: var(--accent, currentColor);
    font: inherit;
    letter-spacing: inherit;
    text-align: inherit;
    text-transform: none;
    white-space: normal;
    overflow-wrap: anywhere;
    text-decoration: underline dotted;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }

  .invitation:hover,
  .invitation:focus-visible {
    text-decoration-style: solid;
  }

  .invitation:focus-visible {
    outline: 2px solid var(--accent, currentColor);
    outline-offset: 3px;
  }

  .invitation-preview {
    display: none;
    position: fixed;
    inset: auto;
    margin: 0;
    box-sizing: border-box;
    width: max-content;
    max-width: min(28ch, calc(100vw - 24px));
    padding: 0.5rem 0.7rem;
    border: 1px solid var(--border-dim, currentColor);
    border-radius: var(--radius-sm, 4px);
    background: var(--bg-overlay, #101820);
    color: var(--text-main, #f0f0f0);
    font: inherit;
    font-size: 0.875rem;
    line-height: 1.45;
    white-space: normal;
    overflow-wrap: anywhere;
    overflow: hidden;
    pointer-events: auto;
  }

  .invitation-preview:popover-open {
    display: block;
    max-width: min(28ch, calc(100vw - 24px));
  }
</style>

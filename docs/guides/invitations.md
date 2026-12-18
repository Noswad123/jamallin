# Contextual invitations

Invitations offer an optional side conversation without interrupting the main
reading flow. The interaction is shared across About's highlighted phrases and
the `lore?` links in project details and project cards. Its dotted underline and
accent are provisional styling, not a finalized website theme.

Use an invitation when there is a specific question and genuine content behind
it. Keep ordinary navigation and external links ordinary; do not turn every word
into a hidden interaction.

## Reader behavior

- Mouse/pen hover or keyboard-visible focus previews a short question.
- Click, Enter/Space on a button, or a single tap opens its parent-owned aside.
  Link invitations instead navigate normally, including modified/new-tab clicks.
- About shows at most one aside at a time. Its Close button returns focus to the
  originating phrase; Escape does the same when focus is in that aside or its
  trigger.
- Previews contain plain text, never a long story or interactive controls. They
  are hoverable, dismiss with Escape, and close on activation, blur, scroll,
  resize, or removal.

The native manual Popover API puts previews above clipped/transformed project
panels. They are clamped to the viewport and can appear above their phrase.
Browsers without that API retain the native action and accessible description,
but omit the visual preview. Button disclosures require JavaScript; the main
introduction and real links do not depend on hovering or opening an aside.

## Reusing the component

Import `Invitation` from `$lib/components/Invitation.svelte`. Supply `prompt` and
child content; `href` selects link behavior:

```svelte
<Invitation
  href="/lore/kitsune"
  prompt="What’s the story behind the name?"
  ariaLabel="Read the lore behind Kitsune"
>lore?</Invitation>
```

For an inline disclosure, omit `href` and let its page own state:

```svelte
<Invitation
  bind:this={toolsInvitation}
  id="tools-invitation"
  prompt="Why do I keep building my own tools?"
  controls="tools-aside"
  expanded={toolsOpen}
  onclick={() => { toolsOpen = !toolsOpen; }}
>my tools</Invitation>

<aside id="tools-aside" hidden={!toolsOpen}>
  <!-- Relevant content and an accessible Close button belong here. -->
</aside>
```

Optional props are `id`, `ariaLabel`, `controls`, `expanded`, and `onclick`.
Bind the component with `bind:this` and call
`toolsInvitation.focusWithoutPreview()` when closing its parent-owned aside.
This restores focus without immediately reopening the preview just dismissed.
Description IDs are generated per instance. The component uses phrasing markup
so invitations can live inside paragraphs without breaking their HTML structure.
Preserve the `hidden` behavior when styling an aside, and do not move essential
instructions or all contact options behind it.

`npm run test:invitations` checks the component's SSR/ARIA contract. Like the photo
tests, it needs an owned, disk-backed `TMPDIR` and cleanup after the run. Actual
hover, keyboard, touch, and native navigation need browser checks as well.

# Photo Placements

The About page uses three independent, stable slots:

| ID | Slot | Fixed public output | Display ratio |
| --- | --- | --- | --- |
| 1 | `photoSlots.about.portrait` | `/images/slots/about-portrait.webp` | `4 / 5` |
| 2 | `photoSlots.about.everyday` | `/images/slots/about-everyday.webp` | `3 / 4` |
| 3 | `photoSlots.about.nextChapter` | `/images/slots/about-next-chapter.webp` | `3 / 4` |

Slot 1 is the centered lead portrait above the introduction. Slot 2 sits to the
right of “Life is Sweet,” and slot 3 sits to the left of “Still figuring it out.”
The paired sections stack vertically on small screens.

Import `PhotoPlaceholder` from `$lib/components/PhotoPlaceholder.svelte` and
`photoSlots` from `$lib/photo-slots`. Pass `number`, `label`, and optional
`aspectRatio` (default `4 / 3`). Images cover-crop responsively within that box.
Unassigned slots show a number and label. Intentionally empty slots preserve
the same space without placeholder decoration.

## Cyber and Original Pairs

Each slot can have a default/cyber image and an optional real image. The current
About selections are `him` (1), `lauren-jamal` (2), and `jamal-japan` (3), using
their `-cyber` originals as the default. The real exports add `-real` to the fixed
filename, for example `/images/slots/about-portrait-real.webp`.

Hover or keyboard-focus the photo to reveal the original. Moving the mouse away
or moving focus away restores the cyber image. Touch users can tap to switch
versions; keyboard users can also press Space/Enter to toggle or Escape to return
to cyber. The original overlays the default in the same fixed frame, without a
layout shift. Reduced-motion preferences disable the fade. Until the original
loads successfully (or if it fails), the default remains visible.

## Local Authoring

Run the commands below from `frontend/`. After first installing the added
dependencies with `npm ci`, restart the development server; hot reload cannot
install the Vite plugin into an already-running process.

1. Add your own originals under `src/lib/assets/photos/`, optionally in subfolders.
2. Start the frontend with `npm run dev`. Keep its binding on `127.0.0.1`.
3. Open `/about` on the local site, enable **Photo mode**, and choose a placement's button.
4. Search filenames and select a **Default / cyber** photo. Optionally switch the
   library selection target to **Real** and choose its matching original.
   Use **Remove real photo** to return to a single-image slot. Set descriptive
   alt text for the shared scene and maximum width (320-3840 pixels), then save.
   Both variants use that width and description. Small originals are never enlarged;
   orientation is corrected, proportions preserved, and metadata stripped by the WebP export.
5. **Set slot empty** hides image and placeholder while retaining layout space.
   **Restore placeholder** clears the assignment and restores its number/label.
   Neither action modifies originals. No original rename/delete endpoint exists.

The editor loads both selections when reopening a paired slot. If a saved real
source is missing from the library, replace or explicitly remove it before saving;
the editor will not silently discard it. Selecting a cyber filename does not
automatically select its matching real photo.

An empty library works. Unsupported/corrupt files, symlinks, and images above
50 million pixels are skipped. See the [source library guidance](../../frontend/src/lib/assets/photos/README.md).
If an export was replaced outside the editor, it is treated as unowned and will
not be overwritten or deleted; inspect the conflicting file manually.

The editor is a Vite development-only plugin, not a FastAPI API. It requires
HTTP, a loopback socket, exact local Host/Origin matching, and same-origin JSON
POSTs. No LAN binding or public tunnel support is provided. For SSH access use
`ssh -L 5173:127.0.0.1:5173 <host>` and browse `http://localhost:5173` (use the
same actual Vite port on both ends). Forwarded headers do not grant access.
Restart the dev server after installing dependencies or changing Vite/plugin code
or the slot registry (`src/lib/photo-slots.ts`).
Use one dev-server/editor session at a time when saving; simultaneous writers in
separate processes are not supported.

## Publishing

Save persists `src/lib/photo-assignments.json` and fixed, optimized files under
`static/images/slots/`. Include both in the next normal build/deployment; the
manifest includes content-version URLs for cache refresh. Repeated saves do not
accumulate exports. For pairs, publish both the default and `-real.webp` exports.
Clear/empty removes both owned exports. Do not import originals into pages or copy
the source library to public assets. Originals are ignored by Git and excluded from Docker/Cloud
Build source uploads; leave them local. Review selected images and alt text for
privacy before committing the generated exports.

The existing static production build and FastAPI hosting remain unchanged.
Production and Vite preview have no photo toolbar or editor write endpoints.
Publishing does not require a new runtime backend or Sharp on the serving host.

Paired assignments add optional `real` image metadata to the version-1 manifest;
existing single-image assignments still work. Restart the dev server after
updating the editor and do not author paired assignments with older editor code,
which does not preserve their secondary exports. The assignment API preserves an
existing real image when `realSourceId` is omitted, removes it when explicitly
`null`, and exports the selected image when given a source ID. The current UI
always sends its explicit real-image selection (or `null`).

## Focused Tests

`npm run test:photos` exercises synthetic fixture images, local HTTP security,
storage ownership, rollback, and rendered placeholder states. Use a unique,
disk-backed `TMPDIR` under `~/.cache/agent-test-runs` with exit/signal cleanup;
the tests refuse an unset `TMPDIR` and remove their own fixtures via teardown.
No real library photos are needed.

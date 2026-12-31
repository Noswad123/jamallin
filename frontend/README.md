# Personal website frontend

The Svelte 5/SvelteKit frontend for this personal website, using TypeScript,
Tailwind CSS, and Vite. See the [project README](../README.md) and
[documentation index](../docs/index.md) for the wider project.

## Setup and development

Use Node **22.12.0**, pinned in [package.json](package.json) via Volta and used
by the repository's Docker build. The commands below run from `frontend/`.
For initial setup, start at the repository root:

```sh
cd frontend
npm ci
```

`npm ci` installs the locked dependencies; the package's `prepare` script also
runs SvelteKit sync to generate local configuration.

Start the development server:

```sh
npm run dev

# Or open the site in a new browser tab:
npm run dev -- --open
```

Use the URL printed by Vite (normally `http://127.0.0.1:5173`). The dev server
is configured to bind to `127.0.0.1`; keep it loopback-only for the local photo
editor. On `/about`, **Photo mode** can write photo assignments and optimized
exports to the working tree. See the [photo placement guide](../docs/guides/photo-placements.md)
for authoring, SSH forwarding, privacy, and restart requirements.

## Checks

```sh
npm run check
npm run check:watch
npm run lint
```

- `check` runs SvelteKit sync and Svelte/TypeScript diagnostics using `tsconfig.json`.
- `check:watch` runs those diagnostics in watch mode.
- `lint` checks formatting with Prettier; it is not a separate ESLint check.
  `npm run format` rewrites files across the frontend, so use it only when you
  intend those formatting changes.

## Build and preview

```sh
npm run build
npm run test:static-routes
npm run preview
```

The build uses the already-configured `@sveltejs/adapter-static` and prerendering
to write the static site to `build/`; no adapter installation is needed.
Routes use trailing slashes so pages are emitted as directory indexes, such as
`build/projects/index.html`, matching the Python server's `StaticFiles(html=True)`.
Production redirects `/projects` to `/projects/` while preserving query parameters.
`test:static-routes` checks the built indexes, including a nested lore page, and
runs after the build in CI. It requires an existing build.
Preview serves an existing production build locally at the URL Vite prints.
It does not rebuild the site or deploy it. Neither preview nor production includes
the photo toolbar or editor write endpoints.

The repository's Docker build copies `frontend/build/` into the backend's
`static/` directory. Running the Python backend alone does not build or serve the
current frontend source; use Vite for frontend development.

## Focused tests

The scripts in [package.json](package.json) use Node's test runner with
`--experimental-strip-types`:

- `npm run test:invitations` checks invitation compilation and the SSR/ARIA contract.
  See the [invitation guide](../docs/guides/invitations.md) for component usage
  and browser checks still needed for interactive behavior.
- `npm run test:photos` checks the photo editor using synthetic images, local HTTP
  requests, storage/rollback checks, and rendered placeholder states. It needs no
  real library photos; see the [photo placement guide](../docs/guides/photo-placements.md).

Both suites require an owned, unique, disk-backed `TMPDIR`. First verify that
`${XDG_CACHE_HOME:-$HOME/.cache}` is on disk rather than a RAM-backed filesystem
and has sufficient free space (for example, inspect `df -hT` for that directory).
Then, from `frontend/`, run either suite or both with cleanup:

```sh
(
  set -eu
  run_root="${XDG_CACHE_HOME:-$HOME/.cache}/agent-test-runs"
  mkdir -p "$run_root"
  TMPDIR=$(mktemp -d "$run_root/frontend-tests.XXXXXX")
  export TMPDIR
  trap 'rm -rf -- "$TMPDIR"' EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM

  npm run test:invitations
  npm run test:photos
)
```

Tests remove their own fixtures; the subshell removes only its newly created run
directory on exit, including test failure or catchable interruption. These are
focused automated tests, not a substitute for browser interaction checks.

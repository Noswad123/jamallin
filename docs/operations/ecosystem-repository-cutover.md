# Ecosystem repository cutover

## Deployment gate

This is preparation for renaming the ecosystem/lore repository from
`Noswad123/jamal-arcana` to `Noswad123/arcana`, not evidence that the rename or
website deployment has happened. **Do not deploy the new frontend URLs while the
destination is unavailable.**

Pushing or merging to `jamallin/main` automatically starts the Cloud Run
deployment workflow after checks/build pass. There is no separate deployment
approval step in that workflow. Keep these changes local or on a non-deploying
branch until the source gate passes; publishing them to `main` requires deployment
approval, not merely permission to commit or push. Do not manually dispatch a
deployment before that gate either.

The Homebrew migration is complete and is a separate identity:

| Purpose | GitHub repository |
| --- | --- |
| Ecosystem documentation and lore | `Noswad123/arcana` after the pending rename |
| Homebrew distribution | `Noswad123/homebrew-arcana` |

Homebrew's `Noswad123/arcana` tap shorthand resolves to **`homebrew-arcana`**,
not the ecosystem repository. Do not change legacy Homebrew detection fixtures or
installed package state as part of this website cutover.

## Preserved contracts

- The project card keeps its explicit `loreSlug: "jamal-arcana"`, independently
  of its new GitHub URL. Existing `/projects?project=jamal-arcana` and
  `/lore/jamal-arcana` links remain valid.
- The canon file remains `docs/lore/canon/jamal-arcana.md`. Other lore filenames,
  anchors, images, and Jamal Arcana display branding stay unchanged.
- `loreSources.ts` owns the lore repository identity used by Markdown fetches,
  source links, asset roots, and visible source attribution. The ecosystem project
  card in `projects.json` must point to the same repository.
- Raw content uses `HEAD`; source links use `main`. Verify the default branch
  remains `main` at cutover.
- The synthetic `jamal-arcana.local` origin in link resolution is not a network
  dependency and does not need renaming.

## Cutover order

1. Review both the ecosystem and website changes. Commit/push only with user
   authorization. Before the source gate passes, any approved website push must
   target a non-deploying branch, not `main`.
2. Follow the ecosystem repository's
   [rename procedure](https://github.com/Noswad123/arcana/blob/main/docs/operations/ecosystem-repository-rename.md)
   once available. Before cutover its local prepared copy is under
   `~/Projects/arcana/docs/operations/`. Rename the original repository rather
   than creating a second copy. Verify the destination repository is the original
   repository ID `1241900109`, `main` is available, and the old URL redirects.
   Preserve that redirect by leaving the old repository name unused.
3. Publish the reviewed ecosystem documentation. Verify actual GitHub and raw
   URLs for `README.md`, `docs/lore/canon/jamal-arcana.md`, a representative entity
   page such as `docs/lore/wisp.md`, and an existing image such as
   `img/mind-weaver.png`. Do not assume raw-content behavior from an API redirect.
4. Run the focused frontend check from `frontend/`:

   ```sh
   npm run test:lore
   ```

   This is an offline regression check with mocked fetches, not live endpoint or
   rendered website acceptance. Use the repository's disk-backed temporary-output
   policy for any additional builds/checks. After the source gate passes and
   deployment is approved, publish the website using the
   [existing deployment procedure](../deploy.md). A push/merge to `main` is the
   deployment action; the workflow also runs the lore regression check.
5. Verify the deployed site: the ecosystem and Homebrew cards point to distinct
   repositories; both READMEs load; the existing project query selects the
   ecosystem card; the canon and a representative lore page load; source links
   and attribution use `Noswad123/arcana`; relative lore, documentation, and image
   links still reach their intended destinations. Relative README documentation
   links have a pre-existing limitation: the project renderer rewrites images,
   not ordinary document links. Diagnose that separately rather than attributing
   it to a repository rename.

The deployment may rebuild the frontend and replace the served site. It does not
require Homebrew reinstalls, application rebuilds, or desktop process restarts.
If a phase fails, stop and diagnose it. There is no blanket rollback across
GitHub, documentation, and website deployments; do not rename the repository back
or modify package receipts to hide an intermediate state.

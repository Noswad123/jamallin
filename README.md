# My Personal website

![Cowboy programmer](static/assets/cowboy-programmer.jpg)

## Local photo authoring

The About page has three numbered photo placeholders. Run `npm ci` in `frontend/`,
then start or restart `npm run dev` and enable **Photo mode** to choose photos
from `frontend/src/lib/assets/photos/`. The editor is local-only; it is not
included in production. Your existing SSH localhost forward works with the same
port on both ends.

See the [photo placement guide](docs/guides/photo-placements.md) for resizing,
alt text, empty slots, and publishing selections, or browse the
[documentation index](docs/index.md).

## Deployment

Pushes to `main` run the GitHub Actions workflow in `.github/workflows/deploy-cloud-run.yml`.
The workflow checks and builds the Svelte frontend, then deploys the repo to Cloud Run with:

```bash
gcloud run deploy homepage --source . --region us-east1 --project jamallin --allow-unauthenticated
```

Required GitHub repository secrets:

- `GCP_WORKLOAD_IDENTITY_PROVIDER`
- `GCP_SERVICE_ACCOUNT`

# Local Photo Library

Place your own raster originals here (subdirectories are supported). The local
photo editor reads this directory without modifying, renaming, or deleting originals.
An empty library is valid; no example or personal photos ship with this feature.

Supported formats depend on Sharp's installed decoders: JPEG, PNG, WebP, GIF,
TIFF, AVIF, HEIC/HEIF, BMP. Corrupt, unsupported, symlinked, and images above
50 million pixels are skipped. SVG is not accepted.

These are authoring inputs, not public imports. Only selected, optimized WebP
exports in `static/images/slots/` should be published. Originals are ignored by Git
and excluded from Docker/Cloud Build uploads by default; leave them local.
For cyber/original pairs, keep both inputs here (for example `him-cyber.jpeg` and
`him.jpg`), then explicitly select each variant in Photo mode. The editor exports
the default and a matching `-real.webp`; both optimized exports are public.
See [photo placements](../../../../../docs/guides/photo-placements.md).

# Ruve report theme

The shared source for product teams is **ruvehq/ruve-assets**. At implementation time its GitHub repository was empty. Until its first pinned export is available, Lens uses one provisional generated input, `src/theme-generated.ts`. It is a consumer snapshot, never an upstream palette. Replace it with the shared export when available and record the exact revision and sync command here. No shared release or cross-repository drift check is claimed.

The six approved primitives were verified against `ruvehq/getruve-com` at `ec77023c4dbacbc5e3e42f0a6333930310ece093`, `src/style.css` blob `49e1f5bb78d8db1ddb906098cc3cee027cd777f5`. Display, body and data use Space Grotesk Variable, Inter Variable and IBM Plex Mono respectively with local fallbacks. Font binaries are not embedded. The site-specific face treatments are omitted.

The inline ribbon in `src/brand.ts` comes from the same site's `public/mark.svg`, blob `29f1efac350a7687483683def4939356bd22c2ec`. Geometry, gradient stops and clipping are unchanged. HTML supplies the SVG namespace. The header sizes it to 40 px and hides the decorative mark from assistive technology next to the visible product name. Only local fragment references are allowed. Keep official artwork separate from theme variables.

`src/style.ts` consumes the generated custom properties directly. Keep report-specific surface, action, chart and status roles there. Cream and charcoal define the reading surfaces. Terracotta is a decorative accent. Small interactive text uses a darker action color in light mode and peach in dark mode. Positive, opportunity, declining and unavailable observations retain separate green, amber, warning and neutral treatments with visible values or labels.

Run `npm test` for token contrast checks (4.5 to 1 for ordinary text and 3 to 1 for chart marks and focus), report repeatability and offline policy. Build a fresh report with `node dist/cli.js demo --no-open`. Test the embedded HTML without network access in light and dark schemes. Compare `node dist/cli.js demo --format json` against the pre-theme build. Avoid external styles, font requests and runtime asset lookups.

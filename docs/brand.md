# Ruve report theme

Lens pins [ruvehq/ruve-assets 1.0.0](https://github.com/ruvehq/ruve-assets/tree/6f76a83c6483e99f8c31accd32a1b35a72b6428a/tokens). The five files in `vendor/ruve` are byte-for-byte copies of the release. Its six brand primitives, typography and ribbon were checked against the website at revision `ec77023c4dbacbc5e3e42f0a6333930310ece093`. The ribbon SVG has Git blob ID `29f1efac350a7687483683def4939356bd22c2ec`.

## Updating the pin

1. Review an immutable upstream revision, including the verifier, lock hashes, CSS and SVG. Replace the entire vendor directory from that revision's tokens directory. Write the upstream SHA with a trailing newline to `ruve-assets.commit`. From the repository root regenerate `sha256sum ruve-assets.commit vendor/ruve/* > ruve-assets.sha256` from the verified release. Update the pinned link above and check the upstream agent instructions.
2. Run `python3 vendor/ruve/check.py` with Python 3.9 or newer. Run `npm run brand:sync` to regenerate `src/theme-generated.ts`. Review and commit the generated diff alongside the vendor files.
3. On Linux run `./check-tokens.sh` to verify all five files and the commit pin offline. Run `npm test`. Every build checks the three input hashes against release.lock and compares the embedded copy byte for byte. CI also runs the upstream CSS and contrast verifier. The lock detects accidental drift. Review establishes trust in the source.
4. Use `node dist/cli.js demo --no-open` to inspect narrow and wide layouts offline in both color schemes. Compare `node dist/cli.js demo --format json` with the previous build for presentation-only changes.

## Offline rendering

The report inlines the shared CSS before Lens styles. The SVG keeps its geometry and gradients. HTML supplies its namespace, and the decorative mark is hidden from assistive technology beside the product name. Only document-local paint references are permitted. Fonts use shared family stacks with local fallbacks. No binaries or runtime downloads are required.

Use shared semantic roles for light surfaces, text, status and focus. Lens supplies dark surfaces and high-contrast status variants, chart shades and a darker light-mode action color. Use visible labels or values with color. Test ordinary text at 4.5 to 1 and focus and chart marks at 3 to 1.

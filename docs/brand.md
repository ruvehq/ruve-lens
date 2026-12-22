# Ruve report theme

Lens pins [ruvehq/ruve-assets 2.0.0](https://github.com/ruvehq/ruve-assets/tree/8bb085b1b1f21482ecbd59aa39a2c8ae0c709f95/tokens). The five files in `vendor/ruve` are byte-for-byte copies of the release. Its three identity colors are Garnet, Parchment and Dark Umber. The isometric block r SVG has Git blob ID `673a85597b32f5d54f968a094d9cc443caf78b69`.

## Updating the pin

1. Review an immutable upstream revision, including the verifier, lock hashes, CSS and SVG. Replace the entire vendor directory from that revision's tokens directory. Write the upstream SHA with a trailing newline to `ruve-assets.commit`. From the repository root regenerate `sha256sum ruve-assets.commit vendor/ruve/* plugins/ruve-lens/.claude-plugin/icon.png > ruve-assets.sha256` from the verified release. Update the pinned link above and check the upstream agent instructions.
2. Run `python3 vendor/ruve/check.py` with Python 3.9 or newer. Run `npm run brand:sync` to regenerate `src/theme-generated.ts`. Review and commit the generated diff alongside the vendor files.
3. On Linux run `./check-tokens.sh` to verify all five files and the commit pin offline. Run `npm test`. Every build checks the three input hashes against release.lock and compares the embedded copy byte for byte. CI also runs the upstream CSS and contrast verifier. The lock detects accidental drift. Review establishes trust in the source.
4. Use `node dist/cli.js demo --no-open` to inspect narrow and wide layouts offline in both color schemes. Compare `node dist/cli.js demo --format json` with the previous build for presentation-only changes.

## Offline rendering

The report inlines the shared CSS before Lens styles. The SVG keeps its geometry in a tight viewBox, with garnet (#A73C48) in both themes. HTML supplies its namespace, and the decorative mark is hidden from assistive technology beside the product name. Fonts use shared family stacks with local fallbacks. The plugin icon comes from exports/ruve-square-light.png at the same pin. No runtime downloads are required.

Use shared semantic roles for light surfaces, text, status and focus. Use Garnet actions with Parchment lettering and neutral steps for secondary details. Use visible labels or values with color. Test ordinary text at 4.5 to 1 and focus and chart marks at 3 to 1.

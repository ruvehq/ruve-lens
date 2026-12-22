# Ruve Lens

Use the shared Ruve brand assets and design tokens from `ruvehq/ruve-assets`. Verify the pinned revision and generation instructions in `docs/brand.md` before changing the theme. Never fork the palette or hand-edit generated values.

Keep reports offline and deterministic. Keep status colors distinct from branding. Test light and dark modes, narrow screens, keyboard focus and contrast. Run `npm test` and compare CLI demo JSON before and after presentation changes.

## Shared Ruve design

Every visual change must use ruvehq/ruve-assets via vendor/ruve/ruve.css.
Prefer --ruve-* semantic roles. Preserve the isometric block r and supply text for statuses.
Do not edit vendor/ruve, duplicate palette values or load remote tokens.
Run ./check-tokens.sh on Linux to verify the pinned commit and full manifest.
Run python3 vendor/ruve/check.py before handoff and test the rendered UI.
Upgrade only by copying the complete tokens directory from a reviewed immutable
release into vendor/ruve and reviewing release.lock and any local asset copies.
Keep the mark terracotta (#C4542D) on every background. Only the lettering may switch for contrast.

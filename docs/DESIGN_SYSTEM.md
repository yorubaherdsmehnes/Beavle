# Beavle design system

One source of truth: `packages/ui/src/theme.css`. Every app imports it (`import "packages/ui/src/theme.css (relative import)"` in a layout,
or `@import "packages/ui/src/theme.css (relative import)"` in the site's `globals.css`). Change the look there, nowhere else.

## Rules

| Thing | Rule |
|---|---|
| Fonts | **Georgia** for headings (`--font-serif`), **Inter** for everything else (`--font-sans`). Nothing else. Inter is bundled in `packages/ui/src/fonts`; Georgia is a system font. |
| Font sizes | **Three only**: `--fs-sm` (0.875rem), `--fs-base` (1rem), `--fs-lg` (fluid 1.875 to 3rem). Hierarchy comes from family, weight, colour and spacing. Tailwind `text-xs..text-9xl` are all mapped onto these three. |
| Main colours | Terracotta `#b5502c`, teal `#0f6b68`, deep navy `#13213b` |
| Background | Ivory `#fbf7ee` (with `--ivory-soft` and `--paper` as its two shades) |
| Contrast | Charcoal `#2e3033` for text and lines (`--charcoal-soft` for secondary text) |

Light tints of terracotta, teal and ivory are used only on navy surfaces (hero, preview card) so text stays readable.
All text and button pairs were checked for WCAG AA (4.5:1) contrast on ivory or navy.

## Roles

- Terracotta: primary action, accents, kickers.
- Teal: links, "live" and positive states, secondary action.
- Navy: headings, header, hero and dark bands (text on navy is ivory).
- Charcoal: body text, borders (as a low-opacity tint).

## Guard

`npm run design:check` fails when app code adds a font size outside the three tokens, another font family, a
Tailwind `text-[..]` size, or a hex colour outside the allow-listed files (theme, hero artwork, manifests, config).

## Known exceptions

- The trademark mark (`.tm`, `.bh-tm`) is sized in `em` relative to its parent so it stays a superscript.
- Tailwind's preflight sets `small`, `sub` and `sup` in percentages; these are not used for layout text.
- Raster brand files (`public/beavle-logo.png`, `logo-mark.png`, `icons/*`, `opengraph-image.png`,
  `twitter-image.png`, `app/icon.png`, `apple-icon.png`) were drawn for a dark background and are unchanged.

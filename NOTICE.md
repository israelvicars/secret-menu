# Notices

## The 🗝️ mark

Secret Menu's mark (toolbar icons in `ext/public/icon/`, the in-page badge, the popup footer and page headers) is
Twemoji 1f5dd "old key", from https://github.com/jdecked/twemoji. Copyright Twitter, Inc. and other contributors.
Licensed under CC-BY 4.0: https://creativecommons.org/licenses/by/4.0/

Changes: the key is recolored light and scaled onto a rounded dark tile (`ext/src/lib/mark.ts`) and rasterized to PNG by
`scripts/build-icons.mjs`. The Apple Color Emoji bitmap is not used anywhere.

## Bundled fonts

DM Sans and Manrope are bundled locally in `site/fonts` and `ext/public/fonts`.
Both use the SIL Open Font License 1.1; copyright notices and full license texts
are included alongside the fonts as `dmsans-OFL.txt` and `manrope-OFL.txt`.

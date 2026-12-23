# Brand

Visa Planner's identity is called **Threshold**. The extension checks whether a salary clears the
legal threshold for a visa, so the identity draws exactly that: a pay bar running through an
upright threshold line. The logo, the typeface and the colours all come from that one idea, and
the panel's own salary chart repeats the same shape.

<p>
  <img src="brand/logo.svg" width="320" alt="Visa Planner logo: a bar crossing an upright line, then the name">
</p>

## Logo

| File | Use |
|---|---|
| [`brand/logo.svg`](brand/logo.svg) | Mark and name, on light grounds |
| [`brand/logo-on-dark.svg`](brand/logo-on-dark.svg) | Mark and name, on dark grounds |
| [`brand/mark.svg`](brand/mark.svg), [`brand/mark-on-dark.svg`](brand/mark-on-dark.svg) | The mark alone, 16 px and up |
| [`brand/icon.svg`](brand/icon.svg), [`brand/icon-small.svg`](brand/icon-small.svg) | Browser toolbar and store icon; the small one is for 16 and 32 px |

- The mark is three rectangles on a 100-unit grid: the part of the bar before the line (30 × 36),
  the line (14 × 88) and the part past the line (32 × 36), with 8-unit gaps. In code the shapes
  live in [`apps/extension/src/shared/brand.ts`](../apps/extension/src/shared/brand.ts).
- Only the segment past the line is violet. Everything else is drawn in the text colour, so the
  mark follows every theme.
- Keep the gaps open: don't join the bar to the line, and don't colour the part before the line.
- The smallest size is 14 px (the panel header). Below that the gaps close.
- The wordmark is Atkinson Hyperlegible Next Bold, outlined. In the UI the name is live text
  next to the mark, never an image of text.

## Colour

Ink and one violet. The violet is the colour of visa stamp ink. It is also the only hue that the
job sites the badge sits on (LinkedIn and StepStone are blue) and the extension's own green, amber
and red results don't use, so the badge reads as a separate tool.

| Role | Light | Dark | Use |
|---|---|---|---|
| Ink (text) | `#16141f` | `#f3f2f7` | Text, the mark's bar and line |
| Brand violet | `#5b3cf0` | `#8f7dff` | The mark's segment past the line, only |
| Button | `#5b3cf0` | `#5b3cf0` | Primary buttons, under white text |
| Links and focus | `#4f2fe0` | `#a99bff` | Links, focus rings |

The full token set for all five themes (Light, Dark, Dim, High contrast and System) is in
[`apps/extension/src/shared/theme.ts`](../apps/extension/src/shared/theme.ts). `theme.test.ts`
checks every pair the UI draws against WCAG 2.2: 4.5:1 for text (7:1 in High contrast), 3:1 for
control edges, focus rings and the mark's violet. A change to the palette has to pass those tests.

Green, amber and red stay reserved for results (eligible, likely, not eligible). The violet is
never used for a result.

## Type

**Atkinson Hyperlegible Next** for everything, from 400 to 700. The Braille Institute designed it
so that letters and figures that look alike in other faces (I, l and 1; 0 and O) stay distinct for
readers with low vision. The panel is mostly salaries, thresholds and law references, so that
matters more here than a separate display face. Its zero has a slash.

- Licence: SIL Open Font License 1.1, with no Reserved Font Name
  ([`OFL.txt`](../apps/extension/public/fonts/OFL.txt), source:
  [google/fonts](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegiblenext)).
- The variable font ships inside the extension as WOFF2 (48 KB), so no request leaves the browser.
  On job sites it is added to the page's font set through the `FontFace` API, because a shadow
  root can't declare `@font-face`. If a page blocks it, the system font takes over.
- Figures are tabular (`font-variant-numeric: tabular-nums`) wherever amounts line up.

## Voice: brief, or an icon

Say it in as few words as possible, and use an icon where one is clear on its own.

- Labels are a word or two ("Tax", "Rent", "Routes", "Save"). Sentences are for what can't be a
  label: a warning, an error, the disclaimer.
- Don't repeat what the screen already shows. For example, the job category picker shows the
  category, so no note above it names the category again.
- Keep a word next to an icon wherever the icon alone could be read two ways (Save, Saved jobs).
  An icon-only control has an `aria-label` that names what it does ("Edit your profile in
  Settings"), and every icon is `aria-hidden`.
- Never cut the official sources, the "estimate" labels or the disclaimer. Shorten their wording
  instead.

### Icons

Icons follow the mark: filled shapes on a 16-unit grid with square ends and no outlines, drawn
in the text colour. They live in
[`apps/extension/src/shared/icons.ts`](../apps/extension/src/shared/icons.ts): bookmark (save),
check (saved), bell (alerts), external (opens a new tab), person (profile) and pencil (edit).
Add a new icon there, in the same style, only when a word would be longer and no clearer.

## How it was made

The identity came out of a brand-identity skill run with three directions: Threshold, Entry Stamp
(passport burgundy, slab serif) and Night Route (petrol and sand, dark first). Each was rendered on
the real panel, and Threshold was picked without the coloured top edge of the first draft.

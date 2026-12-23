/**
 * Registers the bundled brand font with the page, once. A shadow root cannot declare its own
 * @font-face, so the face is added to the document's font set; nothing else on the page uses the
 * name. If the page blocks it, the badge falls back to the system font.
 */
export function loadBrandFont(doc: Document = document): void {
  if (typeof FontFace === 'undefined' || !doc.fonts) return;
  const url = chrome.runtime.getURL('fonts/AtkinsonHyperlegibleNext.woff2');
  const face = new FontFace('Atkinson Hyperlegible Next', `url("${url}") format("woff2")`, { weight: '200 800', display: 'swap' });
  doc.fonts.add(face);
  face.load().catch(() => {
    // The system font stays in use.
  });
}

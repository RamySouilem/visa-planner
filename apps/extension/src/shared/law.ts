/**
 * Turns a German legal citation into plain text for the panel: "§ 19c Abs. 2 AufenthG" becomes
 * "Section 19c(2) AufenthG". The act's own abbreviation stays, so it still matches the official
 * source it links to.
 */
export function plainCitation(text: string): string {
  return text
    .replace(/§§\s*/g, 'Sections ')
    .replace(/§\s*/g, 'Section ')
    .replace(/(\d+[a-z]?) Abs\. (\d+)/g, '$1($2)')
    .replace(/\bAbs\. (\d+)/g, '($1)')
    .replace(/ Satz (\d+)/g, ' sentence $1')
    .replace(/ Nr\. (\d+)/g, ' no. $1')
    .replace(/ und /g, ' and ');
}

/** A reason without its trailing citation in brackets, which the route already shows once. */
export function plainReason(text: string): string {
  return plainCitation(text.replace(/\s*\(§[^)]*\)/g, ''));
}

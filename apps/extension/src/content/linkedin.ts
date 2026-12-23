import { countryFromLocation } from '../shared/country';
import { htmlToText, type JobInfo } from '../shared/job';
import { findSalaryInDescription, parseSalaryText } from '../shared/salary';

/**
 * Reads a LinkedIn job ad without LinkedIn's class names, which change with every redesign.
 * The ad's id is in the address (currentJobId=… on search pages, /jobs/view/… on an ad's own
 * page), and every place that shows the ad, the selected result card and the detail header,
 * links to /jobs/view/<id> or carries the id in a data attribute. The title is that link's text;
 * the company, location and salary are the short lines next to it.
 */

/** The id of the job ad an address points at, or null. */
export function linkedInJobId(rawUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  const fromQuery = url.searchParams.get('currentJobId');
  if (fromQuery && /^\d+$/.test(fromQuery)) return fromQuery;
  return /^\/jobs\/view\/(?:[^/]*-)?(\d+)\/?$/.exec(url.pathname)?.[1] ?? null;
}

const viewLink = (id: string) => new RegExp(`/jobs/view/(?:[^/?#]*-)?${id}(?:[/?#]|$)`);
const otherJobLink = /\/jobs\/view\/(?:[^/?#]*-)?(\d+)/g;

/** Text the user sees, one entry per element's own text, in page order. */
export function textLines(root: Element): string[] {
  const lines: string[] = [];
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest('script, style, template, visa-planner-badge, [hidden]')) continue;
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    // Screen-reader copies such as ".NET Developer with verification" repeat the visible line.
    if (lines.length > 0 && text.startsWith(lines[lines.length - 1]!) && / with verification$/i.test(text)) continue;
    if (text === lines[lines.length - 1]) continue;
    lines.push(text);
  }
  return lines;
}

const WORKPLACE = /\((remote|hybrid|on-site|onsite)\)/i;
const NOT_A_PLACE = /\b(ago|applicants?|applied|viewed|promoted|easy apply|reposted|actively|reviewing|early applicant|response|alumni|connections?|school|employees)\b|\/(yr|mo|hr)\b|^[\d\s.,kK€$£-]+$/i;

/** Whether a short line reads like a job location: "Berlin, Germany", "Germany (Remote)". */
function looksLikePlace(line: string): boolean {
  if (line.length > 80 || NOT_A_PLACE.test(line)) return false;
  return WORKPLACE.test(line) || countryFromLocation(line) !== null || /^[^\d,]+,[^\d,]+(,[^\d,]+)?$/.test(line) || /metropolitan area|region\b/i.test(line);
}

/** "TaskVerse • Germany (Remote) · 2 days ago" → its parts. */
const parts = (line: string) => line.split(/\s[•·]\s|\s[•·]|[•·]\s/).map((p) => p.trim()).filter(Boolean);

/** The workplace note "(Remote)" is not part of the place, and the rent lookup can't use it. */
const cleanPlace = (place: string) => place.replace(WORKPLACE, '').replace(/\s+/g, ' ').trim();

/**
 * The block around a title link that shows this one ad: the nearest ancestor with a few lines of
 * text that doesn't also link to a different ad.
 */
function blockAround(link: Element, id: string): Element {
  let block: Element = link;
  for (let el = link.parentElement, depth = 0; el && depth < 8; el = el.parentElement, depth++) {
    const ids = new Set([...el.innerHTML.matchAll(otherJobLink)].map((m) => m[1]));
    ids.delete(id);
    if (ids.size > 0) break;
    block = el;
    if (textLines(el).length >= 4) break;
  }
  return block;
}

interface Found {
  title: string;
  location: string | null;
  salaryText: string | null;
}

function readBlock(block: Element, title: string): Found {
  const lines = textLines(block);
  const after = lines.slice(Math.max(0, lines.indexOf(title)) + 1).flatMap(parts).slice(0, 8);
  const place = after.find(looksLikePlace) ?? null;
  const salaryText = after.find((l) => /\d\s?[kK]?\s?(€|eur\b|gbp|usd|chf|\$|£)|(€|£|\$)\s?\d/i.test(l)) ?? null;
  return { title, location: place ? cleanPlace(place) || place : null, salaryText };
}

/** The heading above the ad's text, in LinkedIn's English and German interfaces. */
const DESCRIPTION_HEADING = /^(about the job|info zum job|über den job|über die stelle|stellenbeschreibung|job description)$/i;

/**
 * The ad's description: the text after its "About the job" heading, one line per block, so
 * "<strong>Gehalt:</strong> 60.000 €" stays one line. The heading may be wrapped, so the text is
 * looked for after the heading and then after each wrapper.
 */
export function descriptionText(doc: Document): string | null {
  const heading = Array.from(doc.querySelectorAll('h1, h2, h3, h4, [role="heading"]')).find((h) => DESCRIPTION_HEADING.test((h.textContent ?? '').replace(/\s+/g, ' ').trim()));
  for (let node: Element | null = heading ?? null, depth = 0; node && depth < 4; node = node.parentElement, depth++) {
    let html = '';
    for (let next = node.nextElementSibling; next; next = next.nextElementSibling) html += next.outerHTML;
    const text = htmlToText(doc, html).trim();
    if (text) return text;
  }
  return null;
}

export function extractLinkedInJob(doc: Document, url: string): JobInfo | null {
  const id = linkedInJobId(url);
  if (!id) return null;
  const pattern = viewLink(id);
  const links = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[href*="/jobs/view/"]')).filter((a) => pattern.test(a.getAttribute('href') ?? ''));
  const cards = Array.from(doc.querySelectorAll(`[data-job-id="${id}"], [data-occludable-job-id="${id}"]`));

  const found: Found[] = [];
  for (const link of links) {
    const title = textLines(link)[0];
    if (!title || title.length > 150) continue;
    found.push(readBlock(blockAround(link, id), title));
  }
  for (const card of cards) {
    const title = textLines(card)[0];
    if (title) found.push(readBlock(card, title));
  }
  if (found.length === 0) return null;

  // The detail header and the selected card show the same ad: take what each one has.
  const title = found[0]!.title;
  const rawLocation = found.find((f) => f.location)?.location ?? null;
  const salaryText = found.find((f) => f.salaryText)?.salaryText ?? null;
  // The ad's own salary field first; without one, a salary stated in the description.
  const fromField = salaryText ? parseSalaryText(salaryText) : null;
  const description = fromField ? null : descriptionText(doc);
  return {
    title,
    location: rawLocation,
    salary: fromField ?? (description ? findSalaryInDescription(description) : null),
    country: countryFromLocation(rawLocation),
  };
}

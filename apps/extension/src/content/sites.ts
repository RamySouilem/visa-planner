import type { PageSelectors } from '../shared/job';

export type JobSite = 'linkedin' | 'stepstone';

/**
 * Returns which supported job site a URL belongs to when it points at a single
 * job ad, or null for any other page.
 */
export function detectJobSite(rawUrl: string): JobSite | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:') {
    return null;
  }

  if (url.hostname === 'www.linkedin.com') {
    const isJobView = url.pathname.startsWith('/jobs/view/');
    const isJobInSearch = url.pathname.startsWith('/jobs/') && url.searchParams.has('currentJobId');
    return isJobView || isJobInSearch ? 'linkedin' : null;
  }

  if (url.hostname === 'www.stepstone.de' && url.pathname.startsWith('/stellenangebote--')) {
    return 'stepstone';
  }

  return null;
}

/**
 * Page selectors used when a job page has no JSON-LD. These follow the sites' current markup
 * and will need updating when the sites redesign; the JSON-LD path is tried first.
 */
export const PAGE_SELECTORS: Record<JobSite, PageSelectors> = {
  linkedin: {
    title: ['.job-details-jobs-unified-top-card__job-title h1', '.top-card-layout__title', 'h1'],
    location: [
      '.job-details-jobs-unified-top-card__primary-description-container .tvm__text',
      '.topcard__flavor--bullet',
    ],
    salary: ['.job-details-fit-level-preferences button', '.salary.compensation__salary', '.job-details-jobs-unified-top-card__job-insight'],
    description: ['#job-details', '.jobs-description__content', '.description__text'],
  },
  stepstone: {
    title: ['[data-at="header-job-title"]', 'h1'],
    location: ['[data-at="metadata-location"]'],
    salary: ['[data-at="metadata-salary"]'],
    // Guesses at StepStone's markup; its JSON-LD description is read first and usually has the text.
    description: ['[data-at="job-ad-content"]', '[data-at="section-text-description-content"]'],
  },
};

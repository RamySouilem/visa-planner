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

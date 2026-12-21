import { detectJobSite } from './sites';

// Placeholder: later milestones read the job title, city and salary from the
// page, ask the API for an evaluation and render the badge.
const site = detectJobSite(window.location.href);
if (site) {
  document.documentElement.dataset.visaPlanner = site;
}

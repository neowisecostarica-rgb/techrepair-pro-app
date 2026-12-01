export const CONSOLE_SECTIONS = ['overview', 'activity', 'organizations', 'users', 'commercial', 'advertising', 'certification', 'health', 'audit', 'pilot'];

export function getConsoleSection({ search = '', hash = '' }) {
  const requested = new URLSearchParams(search).get('section') ?? hash.slice(1);
  return CONSOLE_SECTIONS.includes(requested) ? requested : 'overview';
}

export function consoleSectionUrl(section) {
  return `/Saas?section=${CONSOLE_SECTIONS.includes(section) ? section : 'overview'}`;
}

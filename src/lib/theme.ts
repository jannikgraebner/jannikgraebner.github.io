// the light and dark mode of the site. the page follows the system's scheme until the visitor clicks the
// button in the header, and the choice is kept in localStorage under `theme`. picking the scheme the
// system already has clears the choice, so the page follows the system again from then on. the head
// script in src/layouts/Base.astro applies a stored choice before the first paint

export type Theme = 'light' | 'dark';

// the page background of each theme, for the browser's toolbar colour (the theme-color meta tags)
export const themeColors: Record<Theme, string> = { light: '#fbfaf7', dark: '#111317' };

const system = () => window.matchMedia('(prefers-color-scheme: dark)');

export function currentTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return system().matches ? 'dark' : 'light';
}

export function toggleTheme() {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
  const followsSystem = next === (system().matches ? 'dark' : 'light');
  const root = document.documentElement;
  if (followsSystem) delete root.dataset.theme;
  else root.dataset.theme = next;
  try {
    if (followsSystem) localStorage.removeItem('theme');
    else localStorage.setItem('theme', next);
  } catch {
    // storage may be blocked (private mode); the choice then lasts for this page only
  }
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = themeColors[next];
  }
  document.dispatchEvent(new CustomEvent('themechange'));
}

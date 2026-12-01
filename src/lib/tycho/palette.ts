// the site's colors for a scene: the values of the CSS custom properties its spec names (./scenes.ts), as an element of
// the page has them, i.e. for the page's theme
import type { Palette } from './scenes';

const two = (value: string) => Math.round(Number(value)).toString(16).padStart(2, '0');

// a computed color, e.g. "rgb(14, 107, 111)", as #rrggbb
export function hexOf(color: string): string | null {
  const match = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(color.trim());
  return match ? `#${two(match[1])}${two(match[2])}${two(match[3])}` : null;
}

// the colors of the custom properties `tokens` at the element. a property the page lacks is left out, so that the
// scene keeps its own color there
export function sitePalette(element: Element, tokens: Iterable<string>): Palette {
  const palette: Palette = {};
  const style = getComputedStyle(element);
  const probe = document.createElement('span');
  probe.hidden = true;
  element.append(probe);
  for (const token of tokens) {
    if (!style.getPropertyValue(token).trim()) continue;
    probe.style.color = `var(${token})`;
    const hex = hexOf(getComputedStyle(probe).color);
    if (hex) palette[token] = hex;
  }
  probe.remove();
  return palette;
}

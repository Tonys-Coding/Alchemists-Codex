/**
 * Handcrafted 16x16 pixel-art SVG icon set for Concept Atelier (Alchemist Grimoire).
 * Replaces all native OS emojis and smooth vector icons with crisp pixel-grid art.
 */

const ICON_SVG = {
  // Faceted pixel difficulty/familiarity gems (replaces 🟢 🟡 🔴)
  'gem-new': `
    <svg class="px-icon px-gem" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="6" y="1" width="4" height="2" fill="#183d28"/>
      <rect x="4" y="3" width="2" height="2" fill="#183d28"/><rect x="10" y="3" width="2" height="2" fill="#183d28"/>
      <rect x="2" y="5" width="2" height="6" fill="#183d28"/><rect x="12" y="5" width="2" height="6" fill="#183d28"/>
      <rect x="4" y="11" width="2" height="2" fill="#183d28"/><rect x="10" y="11" width="2" height="2" fill="#183d28"/>
      <rect x="6" y="13" width="4" height="2" fill="#183d28"/>
      <rect x="6" y="3" width="4" height="10" fill="#3bb26f"/>
      <rect x="4" y="5" width="8" height="6" fill="#3bb26f"/>
      <rect x="6" y="3" width="2" height="4" fill="#9ff2be"/>
      <rect x="4" y="5" width="2" height="2" fill="#9ff2be"/>
      <rect x="8" y="9" width="4" height="2" fill="#237546"/>
      <rect x="6" y="11" width="4" height="2" fill="#237546"/>
    </svg>`,

  'gem-familiar': `
    <svg class="px-icon px-gem" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="6" y="1" width="4" height="2" fill="#4f3309"/>
      <rect x="4" y="3" width="2" height="2" fill="#4f3309"/><rect x="10" y="3" width="2" height="2" fill="#4f3309"/>
      <rect x="2" y="5" width="2" height="6" fill="#4f3309"/><rect x="12" y="5" width="2" height="6" fill="#4f3309"/>
      <rect x="4" y="11" width="2" height="2" fill="#4f3309"/><rect x="10" y="11" width="2" height="2" fill="#4f3309"/>
      <rect x="6" y="13" width="4" height="2" fill="#4f3309"/>
      <rect x="6" y="3" width="4" height="10" fill="#e5a832"/>
      <rect x="4" y="5" width="8" height="6" fill="#e5a832"/>
      <rect x="6" y="3" width="2" height="4" fill="#fff0a8"/>
      <rect x="4" y="5" width="2" height="2" fill="#fff0a8"/>
      <rect x="8" y="9" width="4" height="2" fill="#a86d12"/>
      <rect x="6" y="11" width="4" height="2" fill="#a86d12"/>
    </svg>`,

  'gem-advanced': `
    <svg class="px-icon px-gem" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="6" y="1" width="4" height="2" fill="#4d1212"/>
      <rect x="4" y="3" width="2" height="2" fill="#4d1212"/><rect x="10" y="3" width="2" height="2" fill="#4d1212"/>
      <rect x="2" y="5" width="2" height="6" fill="#4d1212"/><rect x="12" y="5" width="2" height="6" fill="#4d1212"/>
      <rect x="4" y="11" width="2" height="2" fill="#4d1212"/><rect x="10" y="11" width="2" height="2" fill="#4d1212"/>
      <rect x="6" y="13" width="4" height="2" fill="#4d1212"/>
      <rect x="6" y="3" width="4" height="10" fill="#d94444"/>
      <rect x="4" y="5" width="8" height="6" fill="#d94444"/>
      <rect x="6" y="3" width="2" height="4" fill="#ffb3b3"/>
      <rect x="4" y="5" width="2" height="2" fill="#ffb3b3"/>
      <rect x="8" y="9" width="4" height="2" fill="#8f2020"/>
      <rect x="6" y="11" width="4" height="2" fill="#8f2020"/>
    </svg>`,

  // Wax seal status (replaces ✅ ⬜)
  'seal-done': `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="1" width="12" height="14" fill="#1e4a30"/>
      <rect x="1" y="2" width="14" height="12" fill="#1e4a30"/>
      <rect x="3" y="2" width="10" height="12" fill="#3da362"/>
      <rect x="2" y="3" width="12" height="10" fill="#3da362"/>
      <rect x="4" y="8" width="2" height="2" fill="#f7f2dc"/>
      <rect x="6" y="10" width="2" height="2" fill="#f7f2dc"/>
      <rect x="8" y="8" width="2" height="2" fill="#f7f2dc"/>
      <rect x="10" y="6" width="2" height="2" fill="#f7f2dc"/>
      <rect x="12" y="4" width="1" height="2" fill="#f7f2dc"/>
    </svg>`,

  'seal-empty': `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="2" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"/>
      <rect x="4" y="4" width="8" height="8" fill="currentColor" fill-opacity="0.1"/>
    </svg>`,

  // Section & tool pixel icons
  capstone: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="5" width="2" height="7" fill="#d9a441"/>
      <rect x="7" y="3" width="2" height="9" fill="#d9a441"/>
      <rect x="12" y="5" width="2" height="7" fill="#d9a441"/>
      <rect x="4" y="7" width="8" height="5" fill="#e5b95c"/>
      <rect x="2" y="12" width="12" height="2" fill="#9c6b1c"/>
      <rect x="7" y="8" width="2" height="2" fill="#c93b3b"/>
    </svg>`,

  books: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="2" width="4" height="12" fill="#a83b32"/>
      <rect x="3" y="4" width="2" height="2" fill="#e8c36b"/>
      <rect x="6" y="3" width="4" height="11" fill="#3a754f"/>
      <rect x="7" y="5" width="2" height="2" fill="#e8c36b"/>
      <rect x="10" y="1" width="4" height="13" fill="#35588a"/>
      <rect x="11" y="3" width="2" height="2" fill="#e8c36b"/>
    </svg>`,

  scroll: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="2" width="12" height="2" fill="#b8842c"/>
      <rect x="1" y="2" width="2" height="2" fill="#f0c869"/>
      <rect x="13" y="2" width="2" height="2" fill="#f0c869"/>
      <rect x="3" y="4" width="10" height="8" fill="#efe0b6"/>
      <rect x="5" y="6" width="6" height="1" fill="#704a26"/>
      <rect x="5" y="8" width="5" height="1" fill="#704a26"/>
      <rect x="5" y="10" width="6" height="1" fill="#704a26"/>
      <rect x="2" y="12" width="12" height="2" fill="#b8842c"/>
      <rect x="1" y="12" width="2" height="2" fill="#f0c869"/>
      <rect x="13" y="12" width="2" height="2" fill="#f0c869"/>
    </svg>`,

  quill: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="11" y="1" width="3" height="3" fill="currentColor"/>
      <rect x="9" y="3" width="4" height="3" fill="currentColor"/>
      <rect x="7" y="5" width="4" height="3" fill="currentColor"/>
      <rect x="5" y="7" width="4" height="3" fill="currentColor"/>
      <rect x="4" y="10" width="3" height="2" fill="currentColor"/>
      <rect x="2" y="12" width="3" height="2" fill="currentColor"/>
      <rect x="1" y="14" width="2" height="1" fill="currentColor"/>
    </svg>`,

  spark: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="7" y="1" width="2" height="14" fill="currentColor"/>
      <rect x="1" y="7" width="14" height="2" fill="currentColor"/>
      <rect x="5" y="5" width="6" height="6" fill="currentColor"/>
      <rect x="4" y="4" width="2" height="2" fill="currentColor"/>
      <rect x="10" y="10" width="2" height="2" fill="currentColor"/>
      <rect x="10" y="4" width="2" height="2" fill="currentColor"/>
      <rect x="4" y="10" width="2" height="2" fill="currentColor"/>
    </svg>`,

  plus: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="7" y="2" width="2" height="12" fill="currentColor"/>
      <rect x="2" y="7" width="12" height="2" fill="currentColor"/>
    </svg>`,

  shelf: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="1" y="2" width="14" height="2" fill="currentColor"/>
      <rect x="2" y="4" width="3" height="4" fill="currentColor"/>
      <rect x="6" y="5" width="3" height="3" fill="currentColor"/>
      <rect x="10" y="4" width="4" height="4" fill="currentColor"/>
      <rect x="1" y="8" width="14" height="2" fill="currentColor"/>
      <rect x="2" y="10" width="4" height="3" fill="currentColor"/>
      <rect x="8" y="10" width="6" height="3" fill="currentColor"/>
      <rect x="1" y="13" width="14" height="2" fill="currentColor"/>
    </svg>`,

  sun: `
    <svg class="px-icon icon-sun" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="7" y="1" width="2" height="2" fill="currentColor"/>
      <rect x="7" y="13" width="2" height="2" fill="currentColor"/>
      <rect x="1" y="7" width="2" height="2" fill="currentColor"/>
      <rect x="13" y="7" width="2" height="2" fill="currentColor"/>
      <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
      <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
      <rect x="5" y="5" width="6" height="6" fill="currentColor"/>
    </svg>`,

  moon: `
    <svg class="px-icon icon-moon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="6" y="2" width="4" height="2" fill="currentColor"/>
      <rect x="4" y="4" width="4" height="2" fill="currentColor"/>
      <rect x="3" y="6" width="4" height="4" fill="currentColor"/>
      <rect x="4" y="10" width="4" height="2" fill="currentColor"/>
      <rect x="6" y="12" width="6" height="2" fill="currentColor"/>
      <rect x="10" y="10" width="3" height="2" fill="currentColor"/>
    </svg>`,

  gear: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="6" y="1" width="4" height="2" fill="currentColor"/>
      <rect x="6" y="13" width="4" height="2" fill="currentColor"/>
      <rect x="1" y="6" width="2" height="4" fill="currentColor"/>
      <rect x="13" y="6" width="2" height="4" fill="currentColor"/>
      <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
      <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
      <rect x="4" y="4" width="8" height="8" fill="currentColor"/>
      <rect x="6" y="6" width="4" height="4" fill="var(--bg-timber, #261910)"/>
    </svg>`,

  'sound-on': `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="6" width="3" height="4" fill="currentColor"/>
      <rect x="5" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="7" y="2" width="2" height="12" fill="currentColor"/>
      <rect x="11" y="5" width="1" height="6" fill="currentColor"/>
      <rect x="13" y="3" width="1" height="10" fill="currentColor"/>
    </svg>`,

  'sound-off': `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="6" width="3" height="4" fill="currentColor"/>
      <rect x="5" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="7" y="2" width="2" height="12" fill="currentColor"/>
      <rect x="11" y="5" width="2" height="2" fill="currentColor"/>
      <rect x="13" y="7" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="9" width="2" height="2" fill="currentColor"/>
      <rect x="13" y="5" width="2" height="2" fill="currentColor"/>
      <rect x="13" y="9" width="2" height="2" fill="currentColor"/>
    </svg>`,

  copy: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="5" y="2" width="9" height="10" fill="none" stroke="currentColor" stroke-width="2"/>
      <rect x="2" y="5" width="9" height="9" fill="var(--code-bg, #1c1612)" stroke="currentColor" stroke-width="2"/>
    </svg>`,

  close: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
      <rect x="5" y="5" width="2" height="2" fill="currentColor"/>
      <rect x="7" y="7" width="2" height="2" fill="currentColor"/>
      <rect x="9" y="9" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
      <rect x="9" y="5" width="2" height="2" fill="currentColor"/>
      <rect x="5" y="9" width="2" height="2" fill="currentColor"/>
      <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
    </svg>`,

  warning: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="7" y="1" width="2" height="2" fill="#e5a832"/>
      <rect x="5" y="3" width="6" height="3" fill="#e5a832"/>
      <rect x="3" y="6" width="10" height="4" fill="#e5a832"/>
      <rect x="1" y="10" width="14" height="4" fill="#e5a832"/>
      <rect x="7" y="5" width="2" height="5" fill="#23160f"/>
      <rect x="7" y="11" width="2" height="2" fill="#23160f"/>
    </svg>`,

  search: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="4" y="2" width="5" height="2" fill="currentColor"/>
      <rect x="2" y="4" width="2" height="5" fill="currentColor"/>
      <rect x="9" y="4" width="2" height="5" fill="currentColor"/>
      <rect x="4" y="9" width="5" height="2" fill="currentColor"/>
      <rect x="10" y="10" width="2" height="2" fill="currentColor"/>
      <rect x="12" y="12" width="2" height="2" fill="currentColor"/>
    </svg>`,

  magnifier: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="4" y="1" width="5" height="2" fill="currentColor"/>
      <rect x="2" y="3" width="2" height="5" fill="currentColor"/>
      <rect x="9" y="3" width="2" height="5" fill="currentColor"/>
      <rect x="4" y="8" width="5" height="2" fill="currentColor"/>
      <rect x="6" y="4" width="1" height="3" fill="currentColor"/>
      <rect x="5" y="5" width="3" height="1" fill="currentColor"/>
      <rect x="10" y="10" width="2" height="2" fill="currentColor"/>
      <rect x="12" y="12" width="2" height="2" fill="currentColor"/>
    </svg>`,

  'type-minus': `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="3" y="7" width="10" height="2" fill="currentColor"/>
    </svg>`,

  'type-plus': `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="3" y="7" width="10" height="2" fill="currentColor"/>
      <rect x="7" y="3" width="2" height="10" fill="currentColor"/>
    </svg>`,

  castle: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="1" y="2" width="3" height="2" fill="currentColor"/>
      <rect x="6" y="2" width="4" height="2" fill="currentColor"/>
      <rect x="12" y="2" width="3" height="2" fill="currentColor"/>
      <rect x="1" y="4" width="14" height="10" fill="currentColor"/>
      <rect x="6" y="9" width="4" height="5" fill="var(--bg-timber, #261910)"/>
      <rect x="3" y="6" width="2" height="2" fill="var(--bg-timber, #261910)"/>
      <rect x="11" y="6" width="2" height="2" fill="var(--bg-timber, #261910)"/>
    </svg>`,

  chart: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="1" y="13" width="14" height="2" fill="currentColor"/>
      <rect x="2" y="9" width="3" height="4" fill="#3bb26f"/>
      <rect x="6" y="6" width="3" height="7" fill="#e5a832"/>
      <rect x="10" y="2" width="3" height="11" fill="#d94444"/>
    </svg>`,

  bolt: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="8" y="1" width="4" height="2" fill="#e5a832"/>
      <rect x="6" y="3" width="4" height="2" fill="#e5a832"/>
      <rect x="4" y="5" width="8" height="3" fill="#ffe38a"/>
      <rect x="6" y="8" width="4" height="2" fill="#e5a832"/>
      <rect x="4" y="10" width="4" height="2" fill="#e5a832"/>
      <rect x="3" y="12" width="3" height="3" fill="#c9871c"/>
    </svg>`,

  flame: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="7" y="1" width="2" height="3" fill="#d94444"/>
      <rect x="5" y="4" width="6" height="3" fill="#d94444"/>
      <rect x="4" y="7" width="8" height="5" fill="#e58732"/>
      <rect x="6" y="8" width="4" height="4" fill="#ffe38a"/>
      <rect x="5" y="12" width="6" height="2" fill="#b33025"/>
    </svg>`,

  compass: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="5" y="1" width="6" height="2" fill="currentColor"/>
      <rect x="5" y="13" width="6" height="2" fill="currentColor"/>
      <rect x="1" y="5" width="2" height="6" fill="currentColor"/>
      <rect x="13" y="5" width="2" height="6" fill="currentColor"/>
      <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
      <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
      <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
      <rect x="8" y="4" width="2" height="4" fill="#d94444"/>
      <rect x="6" y="8" width="2" height="4" fill="#e5a832"/>
    </svg>`,

  play: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="4" y="2" width="2" height="12" fill="currentColor"/>
      <rect x="6" y="3" width="2" height="10" fill="currentColor"/>
      <rect x="8" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="10" y="6" width="2" height="4" fill="currentColor"/>
      <rect x="12" y="7" width="1" height="2" fill="currentColor"/>
    </svg>`,

  pin: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="5" y="2" width="6" height="2" fill="currentColor"/>
      <rect x="6" y="4" width="4" height="4" fill="currentColor"/>
      <rect x="4" y="8" width="8" height="2" fill="currentColor"/>
      <rect x="7" y="10" width="2" height="5" fill="currentColor"/>
    </svg>`,

  lock: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="5" y="2" width="6" height="2" fill="currentColor"/>
      <rect x="4" y="4" width="2" height="3" fill="currentColor"/>
      <rect x="10" y="4" width="2" height="3" fill="currentColor"/>
      <rect x="2" y="7" width="12" height="7" fill="currentColor"/>
      <rect x="7" y="9" width="2" height="3" fill="var(--bg-timber, #261910)"/>
    </svg>`,

  unlock: `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="6" y="1" width="5" height="2" fill="currentColor"/>
      <rect x="10" y="3" width="2" height="4" fill="currentColor"/>
      <rect x="2" y="7" width="12" height="7" fill="currentColor"/>
      <rect x="7" y="9" width="2" height="3" fill="var(--bg-timber, #261910)"/>
    </svg>`,

  'sidebar-hide': `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="1" y="2" width="14" height="2" fill="currentColor"/>
      <rect x="1" y="12" width="14" height="2" fill="currentColor"/>
      <rect x="1" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="13" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="5" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="9" y="7" width="3" height="2" fill="currentColor"/>
      <rect x="8" y="6" width="2" height="4" fill="currentColor"/>
    </svg>`,

  'sidebar-show': `
    <svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="1" y="2" width="14" height="2" fill="currentColor"/>
      <rect x="1" y="12" width="14" height="2" fill="currentColor"/>
      <rect x="1" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="13" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="5" y="4" width="2" height="8" fill="currentColor"/>
      <rect x="8" y="7" width="3" height="2" fill="currentColor"/>
      <rect x="10" y="6" width="2" height="4" fill="currentColor"/>
    </svg>`,
};

export function pxIcon(name) {
  return ICON_SVG[name] || '';
}

export function pxGemForLevel(levelOrBadge) {
  const key = String(levelOrBadge || '').toLowerCase();
  if (key.includes('advanced') || key.includes('🔴')) return pxIcon('gem-advanced');
  if (key.includes('familiar') || key.includes('intermediate') || key.includes('🟡')) return pxIcon('gem-familiar');
  return pxIcon('gem-new');
}

export function pxStatusIcon(completed) {
  return completed ? pxIcon('seal-done') : pxIcon('seal-empty');
}

/**
 * Replace any stray native OS emojis inside rendered lesson HTML with custom pixel SVGs.
 */
export function replaceNativeEmojis(html) {
  return String(html || '')
    .replace(/🟢/g, pxIcon('gem-new'))
    .replace(/🟡/g, pxIcon('gem-familiar'))
    .replace(/🔴/g, pxIcon('gem-advanced'))
    .replace(/✅/g, pxIcon('seal-done'))
    .replace(/⬜/g, pxIcon('seal-empty'))
    .replace(/🎓/g, pxIcon('capstone'))
    .replace(/📚/g, pxIcon('books'))
    .replace(/📍/g, pxIcon('scroll'));
}

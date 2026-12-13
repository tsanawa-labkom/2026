// Tab dengan pola WAI-ARIA: panah kiri/kanan, Home, End.
import { $$ } from './utils.js?v=202612130748';

let tabs = [];

export function selectTab(tab, focus = false) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.id.replace('tab-', 'panel-')).hidden = !on;
  }
  if (focus) tab.focus();
  if (tab.offsetParent) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  document.dispatchEvent(new CustomEvent('tabchange', { detail: tab.id }));
}

export function initTabs() {
  tabs = $$('[role="tab"]');
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', (e) => {
      const next = { ArrowRight: tabs[(i + 1) % tabs.length], ArrowLeft: tabs[(i - 1 + tabs.length) % tabs.length],
                     Home: tabs[0], End: tabs[tabs.length - 1] }[e.key];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });
}

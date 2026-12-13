// Menu samping (navigation drawer) untuk layar HP. Isinya dibangun dari tab yang ada,
// jadi tidak perlu ditulis dua kali. Di layar ≥ sm, tab biasa yang dipakai.
import { $, $$ } from './utils.js?v=202612130748';
import { selectTab } from './tabs.js?v=202612130748';

const ICON_MENU = '<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></svg>';
const ICON_TUTUP = '<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';

export function initDrawer({ judul = 'Laboratorium Komputer', subjudul = '' } = {}) {
  const openBtn = $('#drawer-open');
  if (!openBtn) return;
  openBtn.innerHTML = ICON_MENU;

  const drawer = document.createElement('dialog');
  drawer.className = 'Drawer';
  drawer.id = 'drawer';
  drawer.setAttribute('aria-label', 'Menu');
  drawer.innerHTML = `
    <div class="Drawer-scroller">
      <nav class="Drawer-sheet" aria-label="Menu utama">
        <div class="flex items-center gap-3 bg-brand-700 px-4 py-4 text-white dark:bg-brand-900">
          <img src="assets/img/logo@2x.webp" width="58" height="56" alt="" class="h-10 w-auto">
          <div class="mr-auto min-w-0"><p class="font-medium leading-tight">${judul}</p><p class="text-xs text-brand-100">${subjudul}</p></div>
          <button type="button" id="drawer-close" class="rounded-full p-2 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white" aria-label="Tutup menu" autofocus>${ICON_TUTUP}</button>
        </div>
        <ul id="drawer-list" class="overflow-y-auto py-2"></ul>
      </nav>
    </div>`;
  document.body.prepend(drawer);

  const scroller = drawer.querySelector('.Drawer-scroller');
  const sheet = drawer.querySelector('.Drawer-sheet');
  const list = drawer.querySelector('#drawer-list');

  // Isi menu dari tab: label, badge, dan tab yang sedang aktif.
  function build() {
    list.innerHTML = $$('[role="tab"]').map((t) => {
      const badge = t.querySelector('span:not([hidden])');
      const label = [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      const aktif = t.getAttribute('aria-selected') === 'true';
      return `<li><button type="button" data-tab="${t.id}" ${aktif ? 'aria-current="page"' : ''}
        class="flex w-full items-center gap-3 px-5 py-3 text-left font-medium hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none
               aria-[current=page]:bg-brand-50 aria-[current=page]:text-brand-700 aria-[current=page]:shadow-[inset_4px_0_0_var(--color-aksen)]
               dark:hover:bg-slate-700 dark:focus-visible:bg-slate-700 dark:aria-[current=page]:bg-slate-700 dark:aria-[current=page]:text-brand-400">
        <span class="mr-auto">${label}</span>${badge ? `<span class="rounded-full bg-aksen px-2 text-xs font-semibold text-slate-900">${badge.textContent}</span>` : ''}
      </button></li>`;
    }).join('');
  }

  async function openDrawer() {
    build();
    drawer.showModal();
    // Fallback: tanpa scroll-initial-target, lompat dulu ke posisi tertutup agar animasi masuk terlihat.
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }
  const closeDrawer = () => scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });

  // Status buka/tutup dibaca dari posisi panel, apa pun cara ia bergerak (geser, tombol, Esc).
  const ambang = 1 / window.innerWidth;
  new IntersectionObserver((entries) => {
    const e = entries.at(-1);
    if (e.intersectionRatio < ambang && drawer.open) { drawer.close(); openBtn.setAttribute('aria-expanded', 'false'); }
    if (e.intersectionRatio === 1) openBtn.setAttribute('aria-expanded', 'true');
  }, { root: drawer, threshold: [ambang, 1] }).observe(sheet);

  // Fallback redup latar untuk browser tanpa scroll-driven animation.
  if (!CSS.supports('animation-timeline: scroll()')) {
    scroller.addEventListener('scroll', () => {
      drawer.style.setProperty('--drawer-backdrop', 1 - scroller.scrollLeft / sheet.offsetWidth);
    });
  }

  openBtn.addEventListener('click', openDrawer);
  drawer.querySelector('#drawer-close').addEventListener('click', closeDrawer);
  drawer.addEventListener('click', (e) => {
    const item = e.target.closest('[data-tab]');
    if (item) { selectTab(document.getElementById(item.dataset.tab)); closeDrawer(); return; }
    if (!sheet.contains(e.target)) closeDrawer(); // ketuk area gelap
  });
  drawer.addEventListener('cancel', (e) => { if (e.cancelable) { e.preventDefault(); closeDrawer(); } });

  // Label bagian yang sedang dibuka, tampil di header HP.
  const label = $('#tab-current');
  const sync = () => {
    const t = $('[role="tab"][aria-selected="true"]');
    if (label && t) label.textContent = [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  };
  document.addEventListener('tabchange', sync);
  sync();
}

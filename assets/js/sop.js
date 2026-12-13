// Tab SOP: dimuat dari assets/data/sop.json (ubah isi SOP di berkas itu).
import { $, esc } from './utils.js?v=202612130748';
import { selectTab } from './tabs.js?v=202612130748';

function item(x) {
  if (typeof x === 'string') return `<li>${esc(x)}</li>`;
  const head = x.label ? `<b>${esc(x.label)}:</b> ` : '';
  const sub = x.sub ? `<ol class="mt-1 list-[lower-alpha] space-y-1 pl-6">${x.sub.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : '';
  return `<li>${head}${esc(x.teks)}${sub}</li>`;
}

function bagian(b) {
  if (b.subjudul) return `<h4 class="mt-5 border-b border-slate-200 pb-1 text-sm font-semibold uppercase tracking-wider text-brand-700 dark:border-slate-700 dark:text-brand-400">${esc(b.subjudul)}</h4>`;
  let isi = '';
  if (b.teks) isi = `<p>${esc(b.teks)}</p>`;
  if (b.kutipan) isi = `<blockquote class="border-l-4 border-aksen pl-3 italic">"${esc(b.kutipan)}"</blockquote>`;
  if (b.daftar) isi = `<ol class="list-decimal space-y-1.5 pl-5">${b.daftar.map(item).join('')}</ol>`;
  return `<section class="mt-4"><h4 class="mb-1.5 font-semibold">${esc(b.judul)}</h4>${isi}</section>`;
}

export async function initSop() {
  const out = $('#sop-out');
  try {
    const res = await fetch('assets/data/sop.json?v=202612130748');
    const data = await res.json();
    out.innerHTML = data.dokumen.map((d, i) => `
      <details class="card group" id="sop-${esc(d.id)}"${i === 0 ? ' open' : ''}>
        <summary class="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
          <span class="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">SOP</span>
          <h3 class="mr-auto text-base font-semibold sm:text-lg">${esc(d.judul)}</h3>
          <span aria-hidden="true" class="text-slate-500 transition-transform group-open:rotate-180">▾</span>
        </summary>
        <div class="text-sm leading-relaxed sm:text-base">${d.bagian.map(bagian).join('')}</div>
      </details>`).join('') +
      `<p class="hint">Disahkan oleh ${esc(data.disahkan)}.</p>`;
  } catch {
    out.innerHTML = '<div class="card"><p class="text-red-600 dark:text-red-400">SOP gagal dimuat. Muat ulang halaman.</p></div>';
  }
}

/** Buka tab SOP dan arahkan ke satu dokumen. */
export function bukaSop(id) {
  selectTab($('#tab-sop'));
  const d = document.getElementById('sop-' + id);
  if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); }
}

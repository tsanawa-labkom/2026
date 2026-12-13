// Komponen tampilan bersama: stat tile, bar meter, tabel dengan bar.
import { esc } from './utils.js?v=202612130748';

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);

export const bar = (p) => `<div class="mt-2 h-2 rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
  <div class="h-2 rounded-full bg-brand-600 dark:bg-brand-400" style="width:${Math.min(100, p || 0)}%"></div></div>`;

export function tile(label, value, sub, extra = '') {
  return `<div class="card mb-0">
    <p class="text-sm text-slate-500 dark:text-slate-400">${label}</p>
    <p class="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">${value}</p>
    <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">${sub}</p>${extra}</div>`;
}

export function groupTable(title, rows, colName) {
  if (!rows.length) return `<div class="card mb-0"><h3 class="mb-2 font-bold">${title}</h3><p class="hint">Belum ada jurnal.</p></div>`;
  const max = Math.max(...rows.map((r) => r.jam));
  const tr = rows.map((r) => `<tr><td>${esc(r.nama)}</td><td class="text-right tabular-nums">${r.sesi}</td>
    <td class="w-2/5"><div class="flex items-center gap-2"><span class="w-8 text-right tabular-nums">${r.jam}</span>
    <div class="h-2 flex-1 rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true"><div class="h-2 rounded-full bg-brand-600 dark:bg-brand-400" style="width:${(r.jam / max) * 100}%"></div></div></div></td></tr>`).join('');
  return `<div class="card mb-0 overflow-x-auto"><h3 class="mb-2 font-bold">${title}</h3>
    <table class="tbl"><thead><tr><th scope="col">${colName}</th><th scope="col" class="text-right">Sesi</th><th scope="col">Jam pelajaran</th></tr></thead><tbody>${tr}</tbody></table></div>`;
}

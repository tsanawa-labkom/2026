// Tab Ringkasan dan Jurnal Belum Diisi (keduanya dari satu data ringkasan bulanan).
import { $, $$, esc, shortLab, shortDate, longDate, monthLabel, todayStr, toast } from '../utils.js';
import { adminCall } from './session.js';

let data = null;

const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
const bar = (p) => `<div class="mt-2 h-2 rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
  <div class="h-2 rounded-full bg-brand-600 dark:bg-brand-400" style="width:${Math.min(100, p || 0)}%"></div></div>`;

function tile(label, value, sub, extra = '') {
  return `<div class="card mb-0">
    <p class="text-sm text-slate-500 dark:text-slate-400">${label}</p>
    <p class="mt-1 text-3xl font-bold tabular-nums">${value}</p>
    <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">${sub}</p>${extra}</div>`;
}

function groupTable(title, rows, colName) {
  if (!rows.length) return `<div class="card mb-0"><h3 class="mb-2 font-bold">${title}</h3><p class="hint">Belum ada jurnal.</p></div>`;
  const max = Math.max(...rows.map((r) => r.jam));
  const tr = rows.map((r) => `<tr><td>${esc(r.nama)}</td><td class="text-right tabular-nums">${r.sesi}</td>
    <td class="w-2/5"><div class="flex items-center gap-2"><span class="w-8 text-right tabular-nums">${r.jam}</span>
    <div class="h-2 flex-1 rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true"><div class="h-2 rounded-full bg-brand-600 dark:bg-brand-400" style="width:${(r.jam / max) * 100}%"></div></div></div></td></tr>`).join('');
  return `<div class="card mb-0 overflow-x-auto"><h3 class="mb-2 font-bold">${title}</h3>
    <table class="tbl"><thead><tr><th scope="col">${colName}</th><th scope="col" class="text-right">Sesi</th><th scope="col">Jam pelajaran</th></tr></thead><tbody>${tr}</tbody></table></div>`;
}

function renderRingkasan(s) {
  const k = pct(s.sesiTerisi, s.sesiTerjadwal);
  const tiles = [
    tile('Kepatuhan jurnal', k === null ? '–' : `${k}%`, `${s.sesiTerisi} dari ${s.sesiTerjadwal} sesi terjadwal sudah berjurnal`, k === null ? '' : bar(k)),
    tile('Jurnal belum diisi', s.belumIsi.length, 'sesi terjadwal tanpa jurnal'),
    tile('Kendala belum selesai', s.kendalaTerbuka, `${s.kendalaBulanIni} laporan kendala bulan ini`),
    tile('Jurnal masuk', s.totalJurnal, `${s.hariBerjalan} dari ${s.hariEfektif} hari efektif sudah berjalan`)
  ].join('');
  const labs = s.perLab.map((l) => {
    const p = pct(l.jamTerpakai, l.jamTersedia);
    return tile(`Pemakaian ${esc(shortLab(l.lab))}`, p === null ? '–' : `${p}%`,
      `${l.jamTerpakai} dari ${l.jamTersedia} jam pelajaran · ${l.sesi} sesi`, p === null ? '' : bar(p));
  }).join('');
  return `<div class="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">${tiles}</div>
    <div class="mb-4 grid gap-4 sm:grid-cols-2">${labs}</div>
    <p class="hint mb-4">Pemakaian dihitung dari jurnal yang masuk, dibanding 9 jam pelajaran × hari efektif yang sudah berjalan per lab. Jam yang sama di lab yang sama dihitung sekali.</p>
    <div class="grid gap-4 lg:grid-cols-2">${groupTable('Per mapel / keperluan', s.perMapel, 'Mapel')}${groupTable('Per pengguna', s.perPengguna, 'Nama')}</div>`;
}

function jamText(x) { return x.mulai === x.selesai ? `${x.mulai}` : `${x.mulai}–${x.selesai}`; }

function renderBelum(s) {
  if (!s.belumIsi.length) return '<p class="hint">Semua sesi yang sudah lewat sudah berjurnal.</p>';
  const tr = s.belumIsi.map((x) => `<tr><td class="whitespace-nowrap">${esc(shortDate(x.tanggal))}</td><td>${jamText(x)}</td>
    <td class="whitespace-nowrap">${esc(shortLab(x.lab))}</td><td>${esc(x.kelas)}</td><td>${esc(x.mapel)}</td><td>${esc(x.nama)}</td>
    <td class="text-xs">${esc(x.sumber)}</td></tr>`).join('');
  return `<table class="tbl"><thead><tr><th scope="col">Tanggal</th><th scope="col">Jam ke</th><th scope="col">Lab</th><th scope="col">Kelas</th>
    <th scope="col">Mapel</th><th scope="col">Guru</th><th scope="col">Sumber</th></tr></thead><tbody>${tr}</tbody></table>`;
}

/** Teks pengingat per guru, siap ditempel ke grup. */
function teksWA(s) {
  const per = {};
  s.belumIsi.forEach((x) => { (per[x.nama || '(tanpa nama)'] ||= []).push(x); });
  const blok = Object.keys(per).sort().map((n) => `*${n}*\n` + per[n]
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.mulai - b.mulai)
    .map((x) => `- ${longDate(x.tanggal)}, jam ke-${jamText(x)}, ${shortLab(x.lab)}${x.kelas ? ` (${x.kelas})` : ''}`).join('\n'));
  return `Pengingat jurnal Laboratorium Komputer (${monthLabel(s.bulan)})\nSesi berikut belum ada jurnalnya:\n\n${blok.join('\n\n')}\n\nMohon diisi di halaman jurnal lab. Terima kasih.`;
}

export async function loadSummary() {
  const out = $('#s-out');
  const bulan = $('#s-bulan').value;
  out.innerHTML = '<div class="card"><p class="hint">Memuat…</p></div>';
  try {
    data = await adminCall('adminSummary', { bulan });
    $$('.print-bulan').forEach((el) => { el.textContent = monthLabel(data.bulan); });
    out.innerHTML = renderRingkasan(data);
    $('#b-out').innerHTML = renderBelum(data);
    const badge = $('#badge-belum');
    badge.textContent = data.belumIsi.length;
    badge.hidden = !data.belumIsi.length;
    const bk = $('#badge-kendala');
    bk.textContent = data.kendalaTerbuka;
    bk.hidden = !data.kendalaTerbuka;
  } catch (err) {
    out.innerHTML = `<div class="card"><p class="text-red-600 dark:text-red-400">${esc(err.message)}</p></div>`;
  }
}

export function initRingkasan() {
  $('#s-bulan').value = todayStr().slice(0, 7);
  $('#s-muat').addEventListener('click', loadSummary);
  $('#s-bulan').addEventListener('change', loadSummary);
  $('#s-cetak').addEventListener('click', () => window.print());
  $('#b-cetak').addEventListener('click', () => window.print());
  $('#b-salin').addEventListener('click', async () => {
    if (!data?.belumIsi.length) { toast('Tidak ada jurnal yang belum diisi.'); return; }
    try { await navigator.clipboard.writeText(teksWA(data)); toast('Daftar tersalin. Tempel di grup WhatsApp.'); }
    catch { toast('Browser menolak menyalin. Pilih teks tabel secara manual.', true); }
  });
}

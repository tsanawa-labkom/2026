// Tab Ringkasan dan Jurnal Belum Diisi (keduanya dari satu data ringkasan bulanan).
import { $, $$, esc, shortLab, shortDate, longDate, monthLabel, todayStr, toast, loader } from '../utils.js?v=202612130820';
import { adminCall } from './session.js?v=202612130820';
import { pct, bar, tile, groupTable } from '../widgets.js?v=202612130820';

let data = null;

function renderRingkasan(s) {
  const k = pct(s.sesiTerisi, s.sesiTerjadwal);
  const tiles = [
    tile('Kepatuhan jurnal', k === null ? '–' : `${k}%`, `${s.sesiTerisi} dari ${s.sesiTerjadwal} sesi terjadwal sudah diisi jurnalnya`, k === null ? '' : bar(k)),
    tile('Jurnal belum diisi', s.belumIsi.length, `sesi terjadwal tanpa jurnal · ${s.tanpaIzin.length} pemakaian di luar izin`),
    tile('Kendala belum selesai', s.kendalaTerbuka, `${s.kendalaBulanIni} laporan kendala bulan ini`),
    tile('Jurnal masuk', s.totalJurnal, `${s.hariBerjalan} dari ${s.hariEfektif} hari efektif sudah lewat`)
  ].join('');
  const labs = s.perLab.map((l) => {
    const p = pct(l.jamTerpakai, l.jamTersedia);
    return tile(`Pemakaian ${esc(shortLab(l.lab))}`, p === null ? '–' : `${p}%`,
      `${l.jamTerpakai} dari ${l.jamTersedia} jam pelajaran · ${l.sesi} sesi`, p === null ? '' : bar(p));
  }).join('');
  return `<div class="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">${tiles}</div>
    <div class="mb-4 grid gap-4 sm:grid-cols-2">${labs}</div>
    <p class="hint mb-4">Persentase pemakaian membandingkan jam pelajaran yang tercatat di jurnal dengan 9 jam per hari efektif yang sudah lewat, untuk tiap lab. Dua jurnal pada jam dan lab yang sama dihitung satu kali.</p>
    <div class="grid gap-4 lg:grid-cols-2">${groupTable('Per mapel / keperluan', s.perMapel, 'Mapel')}${groupTable('Per pengguna', s.perPengguna, 'Nama')}</div>`;
}

function jamText(x) { return x.mulai === x.selesai ? `${x.mulai}` : `${x.mulai}–${x.selesai}`; }

function renderBelum(s) {
  if (!s.belumIsi.length) return '<p class="hint">Semua sesi yang sudah lewat sudah diisi jurnalnya.</p>';
  const tr = s.belumIsi.map((x) => `<tr><td class="whitespace-nowrap">${esc(shortDate(x.tanggal))}</td><td>${jamText(x)}</td>
    <td class="whitespace-nowrap">${esc(shortLab(x.lab))}</td><td>${esc(x.kelas)}</td><td>${esc(x.mapel)}</td><td>${esc(x.nama)}</td>
    <td class="text-xs">${esc(x.sumber)}</td></tr>`).join('');
  return `<table class="tbl"><thead><tr><th scope="col">Tanggal</th><th scope="col">Jam ke</th><th scope="col">Lab</th><th scope="col">Kelas</th>
    <th scope="col">Mapel</th><th scope="col">Guru</th><th scope="col">Sumber</th></tr></thead><tbody>${tr}</tbody></table>`;
}

function renderIzin(s) {
  if (!s.tanpaIzin.length) return '<p class="hint">Semua jurnal cocok dengan jadwal atau pesanan yang disetujui.</p>';
  const tr = s.tanpaIzin.map((x) => `<tr><td class="whitespace-nowrap">${esc(shortDate(x.tanggal))}</td><td>${jamText(x)}</td>
    <td class="whitespace-nowrap">${esc(shortLab(x.lab))}</td><td>${esc(x.nama)}</td><td>${esc(x.kelas)}</td><td>${esc(x.mapel)}</td>
    <td>${esc(x.jenis)}</td><td class="text-xs">${esc(x.seharusnya || '–')}</td></tr>`).join('');
  return `<table class="tbl"><thead><tr><th scope="col">Tanggal</th><th scope="col">Jam ke</th><th scope="col">Lab</th><th scope="col">Pengguna</th>
    <th scope="col">Kelas</th><th scope="col">Mapel</th><th scope="col">Keterangan</th><th scope="col">Seharusnya</th></tr></thead><tbody>${tr}</tbody></table>`;
}

/** Teks pengingat per guru, siap ditempel ke grup. */
function teksWA(s) {
  const per = {};
  s.belumIsi.forEach((x) => { (per[x.nama || '(tanpa nama)'] ||= []).push(x); });
  const blok = Object.keys(per).sort().map((n) => `*${n}*\n` + per[n]
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.mulai - b.mulai)
    .map((x) => `- ${longDate(x.tanggal)}, jam ke-${jamText(x)}, ${shortLab(x.lab)}${x.kelas ? ` (${x.kelas})` : ''}`).join('\n'));
  const url = new URL('./', location.href).href;
  return `Pengingat jurnal Laboratorium Komputer, ${monthLabel(s.bulan)}.\nJurnal untuk sesi berikut belum diisi:\n\n${blok.join('\n\n')}\n\nMohon diisi lewat ${url}\nTerima kasih.`;
}

export async function loadSummary() {
  const out = $('#s-out');
  const bulan = $('#s-bulan').value;
  out.innerHTML = `<div class="card">${loader()}</div>`;
  try {
    data = await adminCall('adminSummary', { bulan });
    $$('.print-bulan').forEach((el) => { el.textContent = monthLabel(data.bulan); });
    out.innerHTML = renderRingkasan(data);
    $('#b-out').innerHTML = renderBelum(data);
    $('#b-izin').innerHTML = renderIzin(data);
    const badge = $('#badge-belum');
    const nPantau = data.belumIsi.length + data.tanpaIzin.length;
    badge.textContent = nPantau;
    badge.hidden = !nPantau;
    const bp = $('#badge-pesanan');
    bp.textContent = data.pesananMenunggu;
    bp.hidden = !data.pesananMenunggu;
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
    catch { toast('Browser tidak mengizinkan penyalinan. Salin teks tabel secara manual.', true); }
  });
}

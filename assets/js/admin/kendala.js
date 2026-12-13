// Tab Kendala: tindak lanjut laporan kerusakan dari jurnal.
import { $, esc, shortLab, longDate, toast, loader } from '../utils.js?v=202612130748';
import { adminCall } from './session.js?v=202612130748';
import { loadSummary } from './ringkasan.js?v=202612130748';

const WARNA = {
  Baru: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100',
  Diproses: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100',
  Selesai: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100'
};

function card(k) {
  const jam = k.mulai === k.selesai ? k.mulai : `${k.mulai}–${k.selesai}`;
  const opts = ['Baru', 'Diproses', 'Selesai'].map((s) => `<option${s === k.status ? ' selected' : ''}>${s}</option>`).join('');
  return `<form class="card" data-id="${esc(k.id)}">
    <div class="mb-2 flex flex-wrap items-center gap-2">
      <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA[k.status] || ''}">${esc(k.status)}</span>
      <strong>${esc(shortLab(k.lab))}</strong><span class="hint">· ${esc(longDate(k.tanggal))}, jam ke-${jam} · dilaporkan ${esc(k.nama)}${k.kelas ? ` (${esc(k.kelas)})` : ''}</span>
    </div>
    <p class="mb-3 whitespace-pre-line">${esc(k.kendala)}</p>
    <div class="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
      <div class="field"><label class="label" for="st-${esc(k.id)}">Status</label><select class="input" id="st-${esc(k.id)}" name="status">${opts}</select></div>
      <div class="field"><label class="label" for="ct-${esc(k.id)}">Catatan tindak lanjut</label>
        <input class="input" id="ct-${esc(k.id)}" name="catatan" value="${esc(k.catatan)}" placeholder="mis. PSU diganti teknisi"></div>
      <button class="btn" type="submit">Simpan</button>
    </div>
    ${k.selesaiPada ? `<p class="hint mt-2">Selesai ${esc(longDate(k.selesaiPada))}</p>` : ''}
  </form>`;
}

export async function loadKendala() {
  const out = $('#k-out');
  out.innerHTML = `<div class="card">${loader()}</div>`;
  try {
    const list = await adminCall('adminKendala', { filter: $('#k-filter').value });
    out.innerHTML = list.length ? list.map(card).join('')
      : '<div class="card"><p class="hint">Tidak ada laporan kendala yang belum selesai.</p></div>';
  } catch (err) {
    out.innerHTML = `<div class="card"><p class="text-red-600 dark:text-red-400">${esc(err.message)}</p></div>`;
  }
}

export function initKendala() {
  $('#k-filter').addEventListener('change', loadKendala);
  $('#k-muat').addEventListener('click', loadKendala);
  $('#k-out').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      await adminCall('adminUpdKendala', { id: f.dataset.id, status: f.elements.status.value, catatan: f.elements.catatan.value });
      toast('Tindak lanjut tersimpan.');
      await loadKendala();
      loadSummary();
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
    }
  });
}

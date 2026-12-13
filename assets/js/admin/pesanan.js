// Tab Pemesanan: daftar pesanan dan pembatalan oleh admin.
import { $, esc, shortLab, shortDate, todayStr, toast } from '../utils.js';
import { adminCall } from './session.js';
import { loadSummary } from './ringkasan.js';

const WARNA = {
  Aktif: 'text-emerald-700 dark:text-emerald-300',
  Dibatalkan: 'text-slate-500 dark:text-slate-400',
  'Dibatalkan admin': 'text-slate-500 dark:text-slate-400'
};

export async function loadPesanan() {
  const out = $('#ps-out');
  out.innerHTML = '<p class="hint">Memuat…</p>';
  try {
    const list = await adminCall('adminPesanan', { from: $('#ps-from').value });
    if (!list.length) { out.innerHTML = '<p class="hint">Tidak ada pemesanan sejak tanggal itu.</p>'; return; }
    const today = todayStr();
    const tr = list.map((p) => {
      const jam = p.mulai === p.selesai ? p.mulai : `${p.mulai}–${p.selesai}`;
      const aksi = p.status === 'Aktif' && p.tanggal >= today
        ? `<button type="button" class="btn btn-ghost btn-sm" data-batal="${esc(p.id)}">Batalkan</button>` : '';
      return `<tr><td class="whitespace-nowrap">${esc(shortDate(p.tanggal))}</td><td>${jam}</td><td class="whitespace-nowrap">${esc(shortLab(p.lab))}</td>
        <td>${esc(p.nama)}</td><td>${esc(p.kelas)}</td><td>${esc(p.keperluan)}</td>
        <td class="whitespace-nowrap ${WARNA[p.status] || ''}">${esc(p.status)}</td><td class="text-xs">${esc(p.id)}</td><td>${aksi}</td></tr>`;
    }).join('');
    out.innerHTML = `<table class="tbl"><thead><tr><th scope="col">Tanggal</th><th scope="col">Jam ke</th><th scope="col">Lab</th>
      <th scope="col">Pemesan</th><th scope="col">Kelas</th><th scope="col">Keperluan</th><th scope="col">Status</th><th scope="col">ID</th>
      <th scope="col"><span class="visually-hidden">Aksi</span></th></tr></thead><tbody>${tr}</tbody></table>`;
  } catch (err) {
    out.innerHTML = `<p class="text-red-600 dark:text-red-400">${esc(err.message)}</p>`;
  }
}

export function initPesanan() {
  $('#ps-from').value = todayStr();
  $('#ps-muat').addEventListener('click', loadPesanan);
  $('#ps-from').addEventListener('change', loadPesanan);
  // Klik dua kali untuk membatalkan: klik pertama meminta konfirmasi.
  $('#ps-out').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-batal]'); if (!b) return;
    if (b.dataset.yakin !== '1') {
      b.dataset.yakin = '1';
      b.textContent = 'Klik lagi untuk membatalkan';
      setTimeout(() => { if (b.isConnected) { b.dataset.yakin = ''; b.textContent = 'Batalkan'; } }, 4000);
      return;
    }
    b.disabled = true;
    try {
      await adminCall('adminBatalPesan', { id: b.dataset.batal });
      toast('Pemesanan dibatalkan.');
      await loadPesanan();
      loadSummary();
    } catch (err) {
      toast(err.message, true);
      b.disabled = false;
    }
  });
}

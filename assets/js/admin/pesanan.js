// Tab Pemesanan: setujui/tolak permintaan, daftar semua pesanan, dan pembatalan oleh admin.
import { $, esc, shortLab, shortDate, longDate, todayStr, toast, loader } from '../utils.js?v=202612130820';
import { adminCall } from './session.js?v=202612130820';
import { loadSummary } from './ringkasan.js?v=202612130820';

const WARNA = {
  Menunggu: 'text-amber-700 dark:text-amber-300',
  Disetujui: 'text-emerald-700 dark:text-emerald-300',
  Ditolak: 'text-red-700 dark:text-red-300',
  Dibatalkan: 'text-slate-500 dark:text-slate-400',
  'Dibatalkan admin': 'text-slate-500 dark:text-slate-400'
};
const jamTxt = (p) => (p.mulai === p.selesai ? `${p.mulai}` : `${p.mulai}–${p.selesai}`);

function kartu(p) {
  const id = esc(p.id);
  return `<form class="card" data-id="${id}">
    <div class="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <strong>${esc(longDate(p.tanggal))}, jam ke-${jamTxt(p)}, ${esc(shortLab(p.lab))}</strong>
      <span class="hint">diajukan ${esc(p.dibuat)} · ${id}</span>
    </div>
    <p>${esc(p.nama)}${p.kelas ? ` · ${esc(p.kelas)}` : ''} — ${esc(p.keperluan)}</p>
    ${p.ganti ? `<p class="slot slot-busy mt-2 text-sm"><b>Meminta slot terjadwal:</b> ${esc(p.ganti)}</p>` : ''}
    <div class="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
      <div class="field"><label class="label" for="c-${id}">Catatan untuk pemesan (wajib bila ditolak)</label>
        <input class="input" id="c-${id}" name="catatan" placeholder="mis. Sudah dikonfirmasi dengan guru terjadwal"></div>
      <button class="btn" type="submit" name="keputusan" value="Disetujui">Setujui</button>
      <button class="btn btn-ghost" type="submit" name="keputusan" value="Ditolak">Tolak</button>
    </div>
  </form>`;
}

export async function loadPesanan() {
  const out = $('#ps-out'), box = $('#ps-menunggu');
  out.innerHTML = loader();
  try {
    const list = await adminCall('adminPesanan', { from: $('#ps-from').value });
    const today = todayStr();
    // Permintaan menunggu selalu ditampilkan, termasuk yang tanggalnya sebelum filter
    const semua = await adminCall('adminPesanan', { from: today });
    const menunggu = semua.filter((p) => p.status === 'Menunggu');
    box.innerHTML = menunggu.length
      ? `<h2 class="mb-2 px-1 text-lg font-bold">Menunggu persetujuan (${menunggu.length})</h2>${menunggu.map(kartu).join('')}`
      : '<div class="card"><p class="hint">Tidak ada permintaan yang menunggu persetujuan.</p></div>';
    if (!list.length) { out.innerHTML = '<p class="hint">Tidak ada pesanan sejak tanggal itu.</p>'; return; }
    const tr = list.map((p) => {
      const aksi = p.status === 'Disetujui' && p.tanggal >= today
        ? `<button type="button" class="btn btn-ghost btn-sm" data-batal="${esc(p.id)}">Batalkan</button>` : '';
      return `<tr><td class="whitespace-nowrap">${esc(shortDate(p.tanggal))}</td><td>${jamTxt(p)}</td><td class="whitespace-nowrap">${esc(shortLab(p.lab))}</td>
        <td>${esc(p.nama)}</td><td>${esc(p.kelas)}</td><td>${esc(p.keperluan)}${p.ganti ? `<br><small class="hint">Menggantikan: ${esc(p.ganti)}</small>` : ''}</td>
        <td class="whitespace-nowrap ${WARNA[p.status] || ''}">${esc(p.status)}${p.catatanAdmin ? `<br><small class="hint">${esc(p.catatanAdmin)}</small>` : ''}</td>
        <td class="text-xs">${esc(p.id)}</td><td>${aksi}</td></tr>`;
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

  $('#ps-menunggu').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, btn = e.submitter;
    const keputusan = btn?.value;
    const catatan = f.elements.catatan.value.trim();
    if (keputusan === 'Ditolak' && !catatan) {
      toast('Tulis alasan penolakan di kolom catatan.', true);
      f.elements.catatan.focus();
      return;
    }
    f.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    try {
      await adminCall('adminPutusPesan', { id: f.dataset.id, keputusan, catatan });
      toast(keputusan === 'Disetujui' ? 'Permintaan disetujui.' : 'Permintaan ditolak.');
      await loadPesanan();
      loadSummary();
    } catch (err) {
      toast(err.message, true);
      f.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    }
  });

  // Klik dua kali untuk membatalkan pesanan yang sudah disetujui.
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
      toast('Pesanan dibatalkan.');
      await loadPesanan();
      loadSummary();
    } catch (err) {
      toast(err.message, true);
      b.disabled = false;
    }
  });
}

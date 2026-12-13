// Tab Riwayat Jurnal dan cetak.
import { $, esc, shortLab, shortDate, longDate, loader } from './utils.js?v=202612130820';
import { apiGet } from './api.js?v=202612130820';

let lastRows = [];

async function loadRiwayat() {
  const out = $('#r-out');
  const from = $('#r-from').value, to = $('#r-to').value, lab = $('#r-lab').value;
  out.innerHTML = loader();
  try {
    lastRows = (await apiGet({ action: 'jurnal', from, to })).filter((r) => !lab || r.Lab === lab);
    $('#print-range').textContent =
      `Periode ${from ? longDate(from) : '…'} s.d. ${to ? longDate(to) : '…'}${lab ? ' · ' + lab : ''}`;
    if (!lastRows.length) { out.innerHTML = '<p class="hint">Belum ada jurnal pada rentang ini.</p>'; return; }
    const rows = lastRows.map((r, i) => {
      const jam = r['Jam Mulai'] === r['Jam Selesai'] ? r['Jam Mulai'] : `${r['Jam Mulai']}–${r['Jam Selesai']}`;
      const kond = r.Kondisi === 'Ada kendala'
        ? `<span class="text-red-600 dark:text-red-400">Ada kendala</span>: ${esc(r.Kendala)}` : 'Baik';
      return `<tr><td>${i + 1}</td><td class="whitespace-nowrap">${esc(shortDate(r.Tanggal))}</td><td class="whitespace-nowrap">${esc(shortLab(r.Lab))}</td>
        <td>${esc(jam)}</td><td>${esc(r.Kelas)}</td><td>${esc(r['Mapel/Keperluan'])}</td><td>${esc(r.Kegiatan)}</td>
        <td>${esc(r.Nama)}</td><td>${esc(r['Jumlah Pengguna'])}</td><td>${kond}</td></tr>`;
    }).join('');
    out.innerHTML = `<table class="tbl"><thead><tr><th>No</th><th>Tanggal</th><th>Lab</th><th>Jam ke</th><th>Kelas</th>
      <th>Mapel</th><th>Kegiatan</th><th>Pengguna</th><th>Jml</th><th>Kondisi</th></tr></thead><tbody>${rows}</tbody></table>`;
  } catch (err) {
    out.innerHTML = `<p class="text-red-600 dark:text-red-400">${esc(err.message)}</p>`;
  }
}

export function initRiwayat() {
  $('#r-load').addEventListener('click', loadRiwayat);
  $('#r-print').addEventListener('click', async () => { if (!lastRows.length) await loadRiwayat(); window.print(); });
}

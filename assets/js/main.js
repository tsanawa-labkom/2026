// Titik masuk aplikasi.
import { $, esc, shortLab, todayStr, parts, store } from './utils.js?v=202612130820';
import { apiGet, connected } from './api.js?v=202612130820';
import { state } from './state.js?v=202612130820';
import { initTabs } from './tabs.js?v=202612130820';
import { initRipple } from './ripple.js?v=202612130820';
import { initDrawer } from './drawer.js?v=202612130820';
import { initValidation, pairJam } from './forms.js?v=202612130820';
import { initAvailability } from './availability.js?v=202612130820';
import { initJurnal } from './jurnal.js?v=202612130820';
import { initPesan } from './pesan.js?v=202612130820';
import { initRiwayat } from './riwayat.js?v=202612130820';
import { initBeranda } from './beranda.js?v=202612130820';
import { initSop, bukaSop } from './sop.js?v=202612130820';

function fillSelects(cfg) {
  const labOpts = cfg.labs.map((l) => `<option value="${esc(l)}">${esc(shortLab(l))}</option>`).join('');
  ['#j-lab', '#p-lab'].forEach((s) => { $(s).innerHTML = labOpts; });
  $('#r-lab').insertAdjacentHTML('beforeend', labOpts);
  const jamOpts = cfg.jam.map((j) => `<option value="${j.ke}">${j.ke} (${j.mulai}–${j.selesai})</option>`).join('');
  ['#j-mulai', '#j-selesai', '#p-mulai', '#p-selesai'].forEach((s) => { $(s).innerHTML = jamOpts; });
  $('#dl-nama').innerHTML = cfg.nama.map((n) => `<option value="${esc(n)}">`).join('');
  $('#dl-kelas').innerHTML = cfg.kelas.map((n) => `<option value="${esc(n)}">`).join('');
}

function restoreSaved() {
  const nama = store.get('jl_nama'), kode = store.get('jl_kode');
  if (!nama && !kode) return;
  $('#j-ingat').checked = true;
  ['#j-nama', '#p-nama', '#b-nama'].forEach((s) => { $(s).value = nama || ''; });
  ['#j-kode', '#p-kode', '#b-kode'].forEach((s) => { $(s).value = kode || ''; });
}

async function init() {
  initTabs();
  initValidation();
  initRipple();
  initDrawer({ subjudul: 'MTs An-Nawawi 01 Berjan' });
  initSop(); // SOP tidak bergantung pada Google Sheets
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sop]');
    if (b) bukaSop(b.dataset.sop);
  });

  const today = todayStr();
  ['#av-date', '#j-tanggal', '#p-tanggal', '#r-to'].forEach((s) => { $(s).value = today; });
  $('#p-tanggal').min = today;
  const { y, m } = parts(today);
  $('#r-from').value = `${y}-${String(m).padStart(2, '0')}-01`;

  const selesaiMuat = () => $('#page-loader')?.remove();
  if (!connected) {
    selesaiMuat();
    $('#setup-notice').hidden = false;
    $('#av-out').innerHTML = '<p class="hint">Belum terhubung.</p>';
    return;
  }
  try {
    state.cfg = await apiGet({ action: 'config' });
  } catch (err) {
    selesaiMuat();
    $('#av-out').innerHTML = `<p class="text-red-600 dark:text-red-400">Gagal memuat pengaturan: ${esc(err.message)}</p>`;
    return;
  }

  fillSelects(state.cfg);
  pairJam($('#j-mulai'), $('#j-selesai'));
  pairJam($('#p-mulai'), $('#p-selesai'));
  restoreSaved();

  selesaiMuat();
  initBeranda();
  initAvailability();
  initJurnal();
  initPesan();
  initRiwayat();
}

init();

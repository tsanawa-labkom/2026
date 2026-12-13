// Tab Inventaris: peta unit (mis. PC per nomor), barang per jenis, tambah/ubah/hapus, tambah massal, cetak.
import { $, $$, esc, shortLab, longDate, todayStr, toast, loader } from '../utils.js?v=202612130820';
import { adminCall } from './session.js?v=202612130820';
import { pct, bar, tile } from '../widgets.js?v=202612130820';

const LABS = ['Laboratorium Komputer 1', 'Laboratorium Komputer 2'];
let items = [];

const nomor = (unit) => unit.replace(/^\D*\s*/, '') || unit;
const urutUnit = (a, b) => a.unit.localeCompare(b.unit, 'id', { numeric: true });

function filtered() {
  const lab = $('#inv-lab').value, kondisi = $('#inv-kondisi').value, q = $('#inv-cari').value.trim().toLowerCase();
  return items.filter((x) => (!lab || x.lab === lab) &&
    (!kondisi || x.rusak + x.perbaikan > 0) &&
    (!q || [x.nama, x.unit, x.kode, x.spek, x.kategori, x.catatan].join(' ').toLowerCase().includes(q)));
}

function ringkasan(list) {
  return LABS.map((lab) => {
    const pc = list.filter((x) => x.lab === lab && x.unit && /^pc$/i.test(x.kategori));
    const baik = pc.filter((x) => x.status === 'Baik').length;
    const semua = list.filter((x) => x.lab === lab);
    const rusak = semua.reduce((n, x) => n + x.rusak, 0), perbaikan = semua.reduce((n, x) => n + x.perbaikan, 0);
    const p = pct(baik, pc.length);
    return tile(`PC siap pakai · ${esc(shortLab(lab))}`, pc.length ? `${baik}/${pc.length}` : '–',
      `${rusak} barang rusak · ${perbaikan} dalam perbaikan`, p === null ? '' : bar(p));
  }).join('');
}

function peta(list) {
  const unit = list.filter((x) => x.unit);
  if (!unit.length) return '';
  return LABS.map((lab) => {
    const perKat = {};
    unit.filter((x) => x.lab === lab).forEach((x) => { (perKat[x.kategori] ||= []).push(x); });
    const kat = Object.keys(perKat);
    if (!kat.length) return '';
    return `<div class="card"><h3 class="mb-3 font-bold">${esc(lab)}</h3>${kat.map((k) => `
      <p class="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">${esc(k)} (${perKat[k].length})</p>
      <div class="mb-4 flex flex-wrap gap-1.5">${perKat[k].sort(urutUnit).map((x) =>
        `<button type="button" class="unit unit-${x.status.toLowerCase()}" data-edit="${esc(x.id)}"
          aria-label="${esc(x.unit)}, ${esc(x.status)}" title="${esc(x.unit)} · ${esc(x.status)}${x.catatan ? ' · ' + esc(x.catatan) : ''}">${esc(nomor(x.unit))}</button>`).join('')}
      </div>`).join('')}
      <div class="flex flex-wrap gap-3 text-xs"><span class="unit unit-baik pointer-events-none">Baik</span>
        <span class="unit unit-rusak pointer-events-none">Rusak</span><span class="unit unit-perbaikan pointer-events-none">Perbaikan</span></div>
    </div>`;
  }).join('');
}

function tahunDana(x) { return [x.tahun, x.dana].filter(Boolean).join(' · '); }

function tabelJenis(list) {
  const jenis = list.filter((x) => !x.unit).sort((a, b) => a.lab.localeCompare(b.lab) || a.kategori.localeCompare(b.kategori) || a.nama.localeCompare(b.nama));
  if (!jenis.length) return '<div class="card"><h3 class="mb-2 font-bold">Barang per jenis</h3><p class="hint">Belum ada barang yang dicatat per jenis.</p></div>';
  const tr = jenis.map((x) => `<tr><td class="whitespace-nowrap">${esc(shortLab(x.lab))}</td><td>${esc(x.kategori)}</td>
    <td><button type="button" class="text-left font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400 print:text-black" data-edit="${esc(x.id)}">${esc(x.nama)}</button></td>
    <td class="text-right tabular-nums">${x.jumlah}</td><td class="text-right tabular-nums">${x.baik}</td>
    <td class="text-right tabular-nums ${x.rusak ? 'font-semibold text-red-700 dark:text-red-400' : ''}">${x.rusak}</td>
    <td class="text-right tabular-nums">${x.perbaikan}</td><td>${esc(x.spek)}</td><td class="whitespace-nowrap">${esc(tahunDana(x))}</td>
    <td>${esc(x.kode)}</td><td class="text-xs">${esc(x.catatan)}</td></tr>`).join('');
  return `<div class="card overflow-x-auto"><h3 class="mb-2 font-bold">Barang per jenis</h3>
    <table class="tbl"><thead><tr><th scope="col">Lab</th><th scope="col">Kategori</th><th scope="col">Nama barang</th>
    <th scope="col" class="text-right">Jumlah</th><th scope="col" class="text-right">Baik</th><th scope="col" class="text-right">Rusak</th>
    <th scope="col" class="text-right">Perbaikan</th><th scope="col">Merek/spesifikasi</th><th scope="col">Tahun · Dana</th>
    <th scope="col">Kode</th><th scope="col">Catatan</th></tr></thead><tbody>${tr}</tbody></table></div>`;
}

function tabelUnit(list) {
  const unit = list.filter((x) => x.unit).sort((a, b) => a.lab.localeCompare(b.lab) || a.kategori.localeCompare(b.kategori) || urutUnit(a, b));
  if (!unit.length) return '';
  const tr = unit.map((x) => `<tr><td class="whitespace-nowrap">${esc(shortLab(x.lab))}</td><td>${esc(x.kategori)}</td><td class="whitespace-nowrap">${esc(x.unit)}</td>
    <td>${esc(x.nama)}</td><td class="${x.status === 'Rusak' ? 'font-semibold text-red-700 dark:text-red-400' : ''}">${esc(x.status)}</td>
    <td>${esc(x.spek)}</td><td class="whitespace-nowrap">${esc(tahunDana(x))}</td><td>${esc(x.kode)}</td><td class="text-xs">${esc(x.catatan)}</td></tr>`).join('');
  return `<details class="card" id="inv-detail"><summary class="cursor-pointer font-bold">Daftar lengkap unit (${unit.length})</summary>
    <div class="mt-3 overflow-x-auto"><table class="tbl"><thead><tr><th scope="col">Lab</th><th scope="col">Kategori</th><th scope="col">Nomor</th>
    <th scope="col">Nama barang</th><th scope="col">Kondisi</th><th scope="col">Merek/spesifikasi</th><th scope="col">Tahun · Dana</th>
    <th scope="col">Kode</th><th scope="col">Catatan</th></tr></thead><tbody>${tr}</tbody></table></div></details>`;
}

function render() {
  const list = filtered();
  const kosong = !items.length
    ? '<div class="card"><p>Inventaris masih kosong. Mulai dengan <b>Tambah massal</b> untuk PC bernomor, lalu <b>Tambah barang</b> untuk TV, AC, UPS, dan lainnya.</p></div>' : '';
  $('#inv-out').innerHTML = `${kosong}<div class="mb-4 grid gap-4 sm:grid-cols-2">${ringkasan(items.filter((x) => !$('#inv-lab').value || x.lab === $('#inv-lab').value))}</div>
    ${peta(list)}${tabelJenis(list)}${tabelUnit(list)}`;
}

export async function loadInventaris() {
  $('#inv-out').innerHTML = `<div class="card">${loader()}</div>`;
  try {
    items = await adminCall('adminInvList');
    render();
  } catch (err) {
    $('#inv-out').innerHTML = `<div class="card"><p class="text-red-600 dark:text-red-400">${esc(err.message)}</p></div>`;
  }
}

/* ---------- Dialog ubah/tambah ---------- */
function setMode(mode) {
  const f = $('#f-inv');
  f.elements.mode.value = mode;
  $$('[data-mode]', f).forEach((el) => { el.hidden = el.dataset.mode !== mode; });
  $('#i-unit').required = mode === 'unit';
}

function bukaDialog(item = null) {
  const f = $('#f-inv');
  f.reset();
  $('#inv-judul').textContent = item ? 'Ubah barang' : 'Tambah barang';
  $('#inv-hapus').hidden = !item;
  $('#inv-hapus').dataset.yakin = '';
  $('#inv-hapus').textContent = 'Hapus';
  $('#inv-diperbarui').textContent = item?.diperbarui ? `Diperbarui ${item.diperbarui}` : '';
  f.elements.lab.value = item?.lab || $('#inv-lab').value || LABS[0];
  if (item) {
    for (const k of ['id', 'kategori', 'nama', 'unit', 'spek', 'tahun', 'dana', 'kode', 'catatan', 'tglPerbaikan', 'baik', 'rusak', 'perbaikan']) {
      if (f.elements[k]) f.elements[k].value = item[k] ?? '';
    }
    if (item.unit) f.elements.status.value = item.status;
  } else {
    f.elements.id.value = '';
  }
  setMode(item?.unit ? 'unit' : 'jenis');
  $('#inv-dialog').showModal();
}

async function simpan(e) {
  e.preventDefault();
  const f = e.target;
  if (!f.checkValidity()) { f.reportValidity(); return; }
  const data = Object.fromEntries(new FormData(f));
  if (data.mode === 'jenis') data.unit = '';
  const btn = f.querySelector('[type="submit"]');
  btn.disabled = true;
  try {
    await adminCall('adminInvSimpan', data);
    $('#inv-dialog').close();
    toast('Inventaris tersimpan.');
    await loadInventaris();
  } catch (err) {
    toast(err.message, true);
  } finally {
    btn.disabled = false;
  }
}

async function hapus() {
  const b = $('#inv-hapus');
  if (b.dataset.yakin !== '1') {
    b.dataset.yakin = '1';
    b.textContent = 'Klik lagi untuk menghapus';
    return;
  }
  b.disabled = true;
  try {
    await adminCall('adminInvHapus', { id: $('#f-inv').elements.id.value });
    $('#inv-dialog').close();
    toast('Barang dihapus.');
    await loadInventaris();
  } catch (err) {
    toast(err.message, true);
  } finally {
    b.disabled = false;
  }
}

/* ---------- Dialog massal ---------- */
function pratinjau() {
  const f = $('#f-massal');
  const a = f.elements.awalan.value.trim(), d = +f.elements.dari.value, s = +f.elements.sampai.value;
  const w = Math.max(2, String(s).length);
  $('#m-pratinjau').textContent = a && d && s >= d
    ? `Akan dibuat ${s - d + 1} unit: ${a} ${String(d).padStart(w, '0')} sampai ${a} ${String(s).padStart(w, '0')}.` : '';
}

async function massal(e) {
  e.preventDefault();
  const f = e.target;
  if (!f.checkValidity()) { f.reportValidity(); return; }
  const btn = f.querySelector('[type="submit"]');
  btn.disabled = true;
  try {
    const r = await adminCall('adminInvMassal', Object.fromEntries(new FormData(f)));
    $('#massal-dialog').close();
    toast(`${r.dibuat} unit dibuat${r.dilewati ? `, ${r.dilewati} dilewati karena sudah ada` : ''}.`);
    await loadInventaris();
  } catch (err) {
    toast(err.message, true);
  } finally {
    btn.disabled = false;
  }
}

export function initInventaris() {
  const labOpts = LABS.map((l) => `<option value="${esc(l)}">${esc(shortLab(l))}</option>`).join('');
  $('#inv-lab').insertAdjacentHTML('beforeend', labOpts);
  $('#i-lab').innerHTML = labOpts;
  $('#m-lab').innerHTML = labOpts;

  ['#inv-lab', '#inv-kondisi'].forEach((s) => $(s).addEventListener('change', render));
  $('#inv-cari').addEventListener('input', render);
  $('#inv-tambah').addEventListener('click', () => bukaDialog());
  $('#inv-massal').addEventListener('click', () => {
    const f = $('#f-massal');
    f.elements.lab.value = $('#inv-lab').value || LABS[0];
    pratinjau();
    $('#massal-dialog').showModal();
  });
  $('#inv-out').addEventListener('click', (e) => {
    const b = e.target.closest('[data-edit]');
    if (b) bukaDialog(items.find((x) => x.id === b.dataset.edit));
  });
  $$('input[name="mode"]', $('#f-inv')).forEach((r) => r.addEventListener('change', () => setMode(r.value)));
  $('#f-inv').addEventListener('submit', simpan);
  $('#f-massal').addEventListener('submit', massal);
  $('#f-massal').addEventListener('input', pratinjau);
  $('#inv-hapus').addEventListener('click', hapus);
  $$('[data-tutup]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  // Ketuk di luar kotak dialog menutupnya
  $$('dialog.modal').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  $('#inv-cetak').addEventListener('click', () => {
    $('#inv-tgl-cetak').textContent = `Keadaan per ${longDate(todayStr())}`;
    const det = $('#inv-detail');
    const tadi = det?.open;
    if (det) det.open = true;
    window.print();
    if (det) det.open = tadi;
  });
}

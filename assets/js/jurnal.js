// Tab Isi Jurnal.
import { $, $$, store, toast } from './utils.js?v=202612130820';
import { avCache } from './state.js?v=202612130820';
import { submitForm, resetKeep } from './forms.js?v=202612130820';
import { getAv, itemAt } from './availability.js?v=202612130820';

// Isi kelas, mapel, nama, dan jam selesai dari jadwal bila slotnya terjadwal.
async function autofill() {
  const date = $('#j-tanggal').value, lab = $('#j-lab').value, ke = +$('#j-mulai').value;
  if (!date || !lab || !ke) return;
  try {
    const it = itemAt(await getAv(date), lab, ke);
    if (!it) return;
    $('#j-selesai').value = it.selesai;
    if (!$('#j-kelas').value) $('#j-kelas').value = it.kelas || '';
    if (!$('#j-mapel').value) $('#j-mapel').value = it.mapel || '';
    if (!$('#j-nama').value) $('#j-nama').value = it.nama || '';
  } catch { /* isi manual saja */ }
}

// Pemakai terakhir di lab itu pada hari itu diingatkan tugas penutupan (SOP Setelah Penggunaan no. 3).
async function cekTerakhir() {
  const date = $('#j-tanggal').value, lab = $('#j-lab').value, selesai = +$('#j-selesai').value;
  const el = $('#j-terakhir');
  if (!date || !lab || !selesai) { el.hidden = true; return; }
  try {
    const av = await getAv(date);
    el.hidden = av.terpakai.some((it) => it.lab === lab && it.mulai > selesai);
  } catch { el.hidden = true; }
}

function toggleKendala() {
  const on = $('input[name="kondisi"]:checked').value === 'Ada kendala';
  $('#j-kendala-wrap').hidden = !on;
  $('#j-kendala').required = on;
}

export function initJurnal() {
  ['#j-tanggal', '#j-lab', '#j-mulai'].forEach((s) => $(s).addEventListener('change', async () => { await autofill(); cekTerakhir(); }));
  $('#j-selesai').addEventListener('change', cekTerakhir);
  cekTerakhir();
  $$('input[name="kondisi"]').forEach((r) => r.addEventListener('change', toggleKendala));

  $('#f-jurnal').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    submitForm(f, 'addJurnal', async () => {
      if ($('#j-ingat').checked) { store.set('jl_nama', $('#j-nama').value); store.set('jl_kode', $('#j-kode').value); }
      else { store.del('jl_nama'); store.del('jl_kode'); }
      avCache.delete($('#j-tanggal').value);
      resetKeep(f, ['tanggal', 'lab', 'nama', 'kode']);
      toggleKendala();
      toast('Jurnal tersimpan. Terima kasih.');
    });
  });
}

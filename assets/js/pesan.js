// Tab Pesan Lab: pemesanan dan pembatalan.
import { $, toast } from './utils.js';
import { avCache } from './state.js';
import { submitForm, resetKeep } from './forms.js';
import { selectTab } from './tabs.js';
import { loadAv } from './availability.js';

export function prefillPesan(date, lab, ke) {
  $('#p-tanggal').value = date;
  $('#p-lab').value = lab;
  $('#p-mulai').value = ke;
  $('#p-selesai').value = ke;
  selectTab($('#tab-pesan'));
  $('#p-nama').focus();
}

export function prefillBatal(id) {
  $('#b-id').value = id;
  $('#batal-box').open = true;
  selectTab($('#tab-pesan'));
  $('#b-nama').focus();
}

export function initPesan() {
  $('#f-pesan').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    submitForm(f, 'addPesan', async (d) => {
      avCache.delete($('#p-tanggal').value);
      const h = $('#p-hasil');
      h.textContent = `Pemesanan tercatat (ID ${d.id}). Untuk membatalkan, tekan Batalkan pada slot ini di tab Ketersediaan.`;
      h.hidden = false;
      resetKeep(f, ['tanggal', 'lab', 'jamMulai', 'jamSelesai', 'nama', 'kelas', 'kode']);
      toast('Pemesanan tercatat.');
      loadAv(true);
    });
  });

  $('#f-batal').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    // Kolom readonly tidak ikut validasi bawaan browser, jadi dicek manual.
    if (!$('#b-id').value) { toast('Pilih pesanan yang akan dibatalkan dari tab Ketersediaan.', true); return; }
    submitForm(f, 'batalPesan', async () => {
      avCache.clear();
      resetKeep(f, ['nama', 'kode']);
      $('#batal-box').open = false;
      toast('Pemesanan dibatalkan.');
      loadAv(true);
    });
  });
}

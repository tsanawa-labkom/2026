// Tab Pengaturan: ganti kode akses guru dan kode admin.
import { $, toast } from '../utils.js?v=202612130748';
import { adminCall } from './session.js?v=202612130748';

function matchCheck(baru, ulang) {
  const sync = () => ulang.setCustomValidity(ulang.value && ulang.value !== baru.value ? 'Tidak sama' : '');
  baru.addEventListener('input', sync);
  ulang.addEventListener('input', sync);
  return sync;
}

function bind(form, jenis, baru, ulang, extra = () => ({})) {
  const sync = matchCheck(baru, ulang);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    sync();
    if (!ulang.value) ulang.setCustomValidity('Wajib diisi');
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      await adminCall('adminSetKode', { jenis, kodeBaru: baru.value, ...extra() });
      form.reset();
      toast(jenis === 'admin' ? 'Kode admin diganti. Gunakan kode baru saat masuk berikutnya.' : 'Kode akses guru diganti.');
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
    }
  });
}

export function initPengaturan() {
  bind($('#f-kode-guru'), 'guru', $('#g-baru'), $('#g-ulang'));
  bind($('#f-kode-admin'), 'admin', $('#a-baru'), $('#a-ulang'), () => ({ kodeLama: $('#a-lama').value }));
}

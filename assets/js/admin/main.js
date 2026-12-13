// Titik masuk dasbor admin.
import { $ } from '../utils.js?v=202612130820';
import { apiPost, connected } from '../api.js?v=202612130820';
import { initTabs } from '../tabs.js?v=202612130820';
import { initRipple } from '../ripple.js?v=202612130820';
import { initDrawer } from '../drawer.js?v=202612130820';
import { initValidation } from '../forms.js?v=202612130820';
import { session, setOnExpire, adminCall } from './session.js?v=202612130820';
import { initRingkasan, loadSummary } from './ringkasan.js?v=202612130820';
import { initKendala, loadKendala } from './kendala.js?v=202612130820';
import { initPesanan, loadPesanan } from './pesanan.js?v=202612130820';
import { initPengaturan } from './pengaturan.js?v=202612130820';
import { initInventaris, loadInventaris } from './inventaris.js?v=202612130820';

function showLogin(msg = '') {
  $('#app').hidden = true;
  $('#admin-tabs').hidden = true;
  $('#drawer-open').hidden = true;
  $('#tab-current').hidden = true;
  $('#akun').hidden = true;
  $('#login').hidden = false;
  $('#login-msg').textContent = msg;
  $('#l-kode').focus();
}

let started = false;
function showApp() {
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#admin-tabs').hidden = false;
  $('#drawer-open').hidden = false;
  $('#tab-current').hidden = false;
  $('#akun').hidden = false;
  if (!started) {
    started = true;
    initRingkasan();
    initKendala();
    initPesanan();
    initPengaturan();
    initInventaris();
  }
  loadSummary();
  loadKendala();
  loadPesanan();
  loadInventaris();
}

function init() {
  initTabs();
  initValidation();
  initRipple();
  initDrawer({ subjudul: 'Admin Lab. Komputer' });
  setOnExpire(showLogin);

  if (!connected) { showLogin('Belum terhubung: isi API_URL di assets/js/config.js.'); return; }

  $('#f-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.reportValidity(); return; }
    const btn = f.querySelector('[type="submit"]');
    btn.disabled = true;
    $('#login-msg').textContent = '';
    try {
      const { token } = await apiPost({ action: 'adminLogin', kode: f.elements.kode.value });
      session.set(token);
      f.reset();
      showApp();
    } catch (err) {
      $('#login-msg').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  $('#btn-keluar').addEventListener('click', async () => {
    try { await adminCall('adminLogout'); } catch { /* sesi mungkin sudah habis */ }
    session.clear();
    showLogin('Anda sudah keluar.');
  });

  if (session.get()) showApp(); else showLogin();
}

init();

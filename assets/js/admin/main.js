// Titik masuk dasbor admin.
import { $ } from '../utils.js';
import { apiPost, connected } from '../api.js';
import { initTabs } from '../tabs.js';
import { initRipple } from '../ripple.js';
import { initValidation } from '../forms.js';
import { session, setOnExpire, adminCall } from './session.js';
import { initRingkasan, loadSummary } from './ringkasan.js';
import { initKendala, loadKendala } from './kendala.js';
import { initPesanan, loadPesanan } from './pesanan.js';
import { initPengaturan } from './pengaturan.js';

function showLogin(msg = '') {
  $('#app').hidden = true;
  $('#admin-tabs').hidden = true;
  $('#btn-keluar').hidden = true;
  $('#login').hidden = false;
  $('#login-msg').textContent = msg;
  $('#l-kode').focus();
}

let started = false;
function showApp() {
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#admin-tabs').hidden = false;
  $('#btn-keluar').hidden = false;
  if (!started) {
    started = true;
    initRingkasan();
    initKendala();
    initPesanan();
    initPengaturan();
  }
  loadSummary();
  loadKendala();
  loadPesanan();
}

function init() {
  initTabs();
  initValidation();
  initRipple();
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

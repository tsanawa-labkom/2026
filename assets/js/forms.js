// Validasi formulir, sinkronisasi ARIA, dan pengiriman data.
import { $$, toast } from './utils.js?v=202612130820';
import { apiPost, connected } from './api.js?v=202612130820';

// aria-describedby menunjuk pesan galat hanya saat galat tampil.
function linkError(el, shown) {
  const id = el.dataset.error; if (!id) return;
  const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter((x) => x && x !== id);
  if (shown) ids.push(id);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' ')); else el.removeAttribute('aria-describedby');
}
function syncAria(el) {
  if (!el.matches?.('input, select, textarea')) return;
  const bad = el.matches(':user-invalid');
  el.setAttribute('aria-invalid', bad ? 'true' : 'false');
  linkError(el, bad);
}

export function initValidation() {
  $$('input, select, textarea').forEach(syncAria);
  ['blur', 'change', 'invalid'].forEach((ev) => document.addEventListener(ev, (e) => syncAria(e.target), true));
  document.addEventListener('input', (e) => { if (e.target.hasAttribute?.('aria-invalid')) syncAria(e.target); });
  document.addEventListener('reset', (e) => setTimeout(() => [...e.target.elements].forEach(syncAria)), true);
}

/** Reset formulir tanpa memicu tampilan galat, lalu kembalikan isian yang masih berguna. */
export function resetKeep(form, keys) {
  const keep = Object.fromEntries(keys.map((k) => [k, form.elements[k].value]));
  form.reset();
  Object.entries(keep).forEach(([k, v]) => { form.elements[k].value = v; });
}

export async function submitForm(form, action, after) {
  if (!form.checkValidity()) { form.reportValidity(); form.querySelector(':invalid')?.focus(); return; }
  if (!connected) { toast('Belum terhubung ke Google Sheets (API_URL kosong).', true); return; }
  const btn = form.querySelector('[type="submit"]');
  btn.disabled = true;
  try {
    const data = await apiPost({ action, ...Object.fromEntries(new FormData(form)) });
    await after(data);
  } catch (err) {
    toast(err.message || 'Gagal terhubung. Periksa internet, lalu coba lagi.', true);
  } finally {
    btn.disabled = false;
  }
}

/** Jam selesai tidak boleh sebelum jam mulai. */
export function pairJam(a, b) {
  a.addEventListener('change', () => { if (+b.value < +a.value) b.value = a.value; });
  b.addEventListener('change', () => { if (+b.value < +a.value) a.value = b.value; });
}

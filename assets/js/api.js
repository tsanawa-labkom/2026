// Komunikasi dengan Google Apps Script.
import { API_URL } from './config.js?v=202612130820';

export const connected = /^https:\/\/script\.google\.com\//.test(API_URL);

export async function apiGet(params) {
  const res = await fetch(API_URL + '?' + new URLSearchParams(params));
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Gagal memuat data.');
  return j.data;
}

export async function apiPost(body) {
  // Tanpa header Content-Type agar tidak memicu preflight CORS (Apps Script tidak mendukungnya).
  const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify(body) });
  const j = await res.json();
  if (!j.ok) throw Object.assign(new Error(j.error || 'Gagal menyimpan.'), { code: j.code || '' });
  return j.data;
}

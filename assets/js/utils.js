// Utilitas umum: DOM, tanggal (WIB), penyimpanan lokal, toast.
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const shortLab = (l) => String(l).replace('Laboratorium Komputer', 'Lab Kom');

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
export function parts(s) { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; }
export function hariOf(s) { const { y, m, d } = parts(s); return HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; }
export function longDate(s) { const { y, m, d } = parts(s); return `${hariOf(s)}, ${d} ${BULAN[m - 1]} ${y}`; }
export function shortDate(s) { const { m, d } = parts(s); return `${hariOf(s)} ${d}/${m}`; }

// localStorage bisa diblokir (mode privat); semua akses dibungkus try/catch.
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* abaikan */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* abaikan */ } }
};

const ERR = ['bg-red-700', 'text-white', 'dark:bg-red-700', 'dark:text-white'];
let toastTimer;
export function toast(msg, isErr = false) {
  const t = $('#toast');
  t.textContent = msg;
  ERR.forEach((c) => t.classList.toggle(c, isErr));
  t.classList.add('opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('opacity-100'), isErr ? 7000 : 4000);
}

export function monthLabel(ym) { const [y, m] = ym.split('-').map(Number); return `${BULAN[m - 1]} ${y}`; }

/** Tanggal yyyy-mm-dd ditambah n hari (dihitung di UTC agar tidak bergeser zona waktu). */
export function addDaysStr(ds, n) {
  const { y, m, d } = parts(ds);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Penanda sedang memuat (spinner + teks), dipakai di semua bagian yang menunggu data. */
export const loader = (teks = 'Mohon tunggu, sedang memuat data…') =>
  `<div class="loader" role="status"><span class="spinner" aria-hidden="true"></span><span>${esc(teks)}</span></div>`;

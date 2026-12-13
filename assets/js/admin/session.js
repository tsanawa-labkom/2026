// Sesi admin: token disimpan di sessionStorage (hilang saat tab ditutup).
import { apiPost } from '../api.js?v=202612130820';

const KEY = 'jl_admin_token';
let memToken = null;
let onExpire = () => {};

export const session = {
  get() { try { return sessionStorage.getItem(KEY) || memToken; } catch { return memToken; } },
  set(t) { memToken = t; try { sessionStorage.setItem(KEY, t); } catch { /* pakai memori */ } },
  clear() { memToken = null; try { sessionStorage.removeItem(KEY); } catch { /* abaikan */ } }
};

export function setOnExpire(fn) { onExpire = fn; }

/** Panggil aksi admin; bila sesi habis, kembali ke layar masuk. */
export async function adminCall(action, data = {}) {
  try {
    return await apiPost({ action, token: session.get(), ...data });
  } catch (err) {
    if (err.code === 'AUTH') { session.clear(); onExpire(err.message); }
    throw err;
  }
}

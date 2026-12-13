// Data bersama antarmodul.
export const state = { cfg: null };
export const avCache = new Map(); // tanggal -> data ketersediaan

/** Tanggal paling cepat yang boleh dipesan (SOP: paling lambat H-1). */
export const minPesan = (today) => {
  const n = state.cfg?.minHariPesan ?? 1;
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

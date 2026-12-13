// Tab Ketersediaan: tampilan harian dan pekanan.
import { $, esc, shortLab, todayStr, longDate, shortDate, loader } from './utils.js?v=202612130748';
import { apiGet } from './api.js?v=202612130748';
import { state, avCache, minPesan } from './state.js?v=202612130748';
import { prefillPesan, prefillBatal } from './pesan.js?v=202612130748';

let view = 'day';

export async function getAv(date, force = false) {
  if (!force && avCache.has(date)) return avCache.get(date);
  const d = await apiGet({ action: 'availability', date });
  avCache.set(date, d);
  return d;
}
export const itemAt = (av, lab, ke) => av.terpakai.find((it) => it.lab === lab && it.mulai <= ke && ke <= it.selesai);
const jurnalAt = (av, lab, ke) => av.jurnal.some((it) => it.lab === lab && it.mulai <= ke && ke <= it.selesai);

const legend = (k) => `<div class="mt-3 flex flex-wrap gap-2 text-sm">
  <span class="${k} ${k}-free">Kosong</span><span class="${k} ${k}-busy">Jadwal tetap</span><span class="${k} ${k}-book">Pesanan disetujui</span></div>`;
// Kelas Tailwind harus tertulis utuh agar ikut ter-build: slot slot-free slot-busy slot-book chip chip-free chip-busy chip-book

function istirahatRow(cols) {
  const { istirahat } = state.cfg;
  return `<tr class="istirahat"><td colspan="${cols}">Istirahat ${istirahat.mulai}–${istirahat.selesai}</td></tr>`;
}

function renderDay(av) {
  const { cfg } = state;
  const title = `<p class="mb-2 font-bold">${esc(longDate(av.tanggal))}</p>`;
  if (av.libur) return `${title}<p>Libur${av.keterangan ? ': ' + esc(av.keterangan) : ''}. Tidak ada jadwal lab.</p>`;
  const future = av.tanggal >= todayStr();
  const bisaPesan = av.tanggal >= minPesan(todayStr());
  const menungguAt = (lab, ke) => (av.menunggu || []).filter((it) => it.lab === lab && it.mulai <= ke && ke <= it.selesai).length;
  let rows = '';
  for (const j of cfg.jam) {
    rows += `<tr><td class="whitespace-nowrap">Jam ke-${j.ke}<small class="block text-slate-500 dark:text-slate-400">${j.mulai}–${j.selesai}</small></td>`;
    for (const lab of cfg.labs) {
      const it = itemAt(av, lab, j.ke);
      const done = jurnalAt(av, lab, j.ke) ? '<span class="tag">✔ jurnal terisi</span>' : '';
      const n = menungguAt(lab, j.ke);
      const tunggu = n ? `<span class="tag">⏳ ${n} permintaan menunggu</span>` : '';
      if (it) {
        const pesanan = it.sumber === 'Pemesanan';
        const cls = pesanan ? 'slot-book' : 'slot-busy';
        const label = pesanan ? 'Pesanan disetujui' : it.sumber;
        const aksi = pesanan
          ? (it.id && future ? ` <button type="button" class="btn btn-ghost btn-sm" data-cancel="${esc(it.id)}">Batalkan</button>` : '')
          : (bisaPesan ? ` <button type="button" class="btn btn-ghost btn-sm" data-book="${esc(lab)}|${it.mulai}|1|${it.selesai}">Minta slot</button>` : '');
        const ganti = pesanan && it.menggantikan ? `<br><small>Menggantikan: ${esc(it.menggantikan)}</small>` : '';
        rows += `<td><div class="slot ${cls}"><b>${esc(it.kelas || '-')}</b> · ${esc(it.mapel || '')}<br>${esc(it.nama || '')}${ganti}<br>
          <span class="tag">${esc(label)}${it.id ? ' · ' + esc(it.id) : ''}</span> ${done}${tunggu}${aksi}</div></td>`;
      } else {
        const book = bisaPesan ? `<button type="button" class="btn btn-ghost btn-sm" data-book="${esc(lab)}|${j.ke}">Pesan</button>` : '';
        rows += `<td><div class="slot slot-free"><span>Kosong ${done}${tunggu}</span>${book}</div></td>`;
      }
    }
    rows += '</tr>';
    if (j.ke === cfg.istirahat.setelahJam) rows += istirahatRow(cfg.labs.length + 1);
  }
  const head = cfg.labs.map((l) => `<th scope="col">${esc(shortLab(l))}</th>`).join('');
  return `${title}<div class="overflow-x-auto"><table class="tbl table-fixed">
    <thead><tr><th scope="col" class="w-[4.6rem] sm:w-28">Jam</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>${legend('slot')}`;
}

function renderWeek(days) {
  const { cfg } = state;
  let rows = '';
  for (const j of cfg.jam) {
    rows += `<tr><td class="whitespace-nowrap">Jam ke-${j.ke}<small class="block text-slate-500 dark:text-slate-400">${j.mulai}</small></td>`;
    for (const d of days) {
      if (d.libur) { rows += `<td class="text-center text-xs text-slate-500 dark:text-slate-400" title="${esc(d.keterangan || 'Libur')}">Libur</td>`; continue; }
      rows += '<td class="text-center">' + cfg.labs.map((lab, i) => {
        const it = itemAt(d, lab, j.ke);
        const cls = !it ? 'chip-free' : it.sumber === 'Pemesanan' ? 'chip-book' : 'chip-busy';
        const title = it ? `${shortLab(lab)}: ${it.kelas} ${it.mapel} – ${it.nama}` : `${shortLab(lab)}: kosong`;
        return `<span class="chip ${cls}" title="${esc(title)}">L${i + 1}</span>`;
      }).join('') + '</td>';
    }
    rows += '</tr>';
    if (j.ke === cfg.istirahat.setelahJam) rows += istirahatRow(days.length + 1);
  }
  const head = days.map((d) => `<th scope="col" class="text-center">${esc(shortDate(d.tanggal))}</th>`).join('');
  return `<p class="hint mb-2">L1 = Lab Kom 1, L2 = Lab Kom 2. Untuk detail, arahkan kursor ke kotaknya atau buka tampilan Hari.</p>
    <div class="overflow-x-auto"><table class="tbl"><thead><tr><th scope="col">Jam</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>${legend('chip')}`;
}

export async function loadAv(force = false) {
  const out = $('#av-out');
  const date = $('#av-date').value || todayStr();
  out.innerHTML = loader();
  try {
    if (view === 'day') {
      out.innerHTML = renderDay(await getAv(date, force));
    } else {
      const days = await apiGet({ action: 'week', date });
      days.forEach((d) => avCache.set(d.tanggal, d));
      out.innerHTML = renderWeek(days);
    }
  } catch (err) {
    out.innerHTML = `<p class="text-red-600 dark:text-red-400">${esc(err.message)}</p>`;
  }
}

export function initAvailability() {
  $('#av-date').addEventListener('change', () => loadAv());
  $('#av-refresh').addEventListener('click', () => { avCache.clear(); loadAv(true); });
  for (const [id, v] of [['#view-day', 'day'], ['#view-week', 'week']]) {
    $(id).addEventListener('click', () => {
      view = v;
      $('#view-day').setAttribute('aria-pressed', v === 'day');
      $('#view-week').setAttribute('aria-pressed', v === 'week');
      loadAv();
    });
  }
  $('#av-out').addEventListener('click', (e) => {
    const c = e.target.closest('[data-cancel]');
    if (c) return prefillBatal(c.dataset.cancel);
    const b = e.target.closest('[data-book]');
    if (b) { const [lab, ke, ambil, sampai] = b.dataset.book.split('|'); prefillPesan($('#av-date').value, lab, ke, ambil === '1', sampai || ke); }
  });
  loadAv();
}

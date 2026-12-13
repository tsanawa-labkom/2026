// Tab Beranda: informasi umum untuk semua pengunjung (tanpa login).
import { $, esc, shortLab, todayStr, longDate, monthLabel, loader } from './utils.js?v=202612130820';
import { apiGet } from './api.js?v=202612130820';
import { state } from './state.js?v=202612130820';
import { getAv, itemAt } from './availability.js?v=202612130820';
import { pct, bar, tile, groupTable } from './widgets.js?v=202612130820';
import { selectTab } from './tabs.js?v=202612130820';

const nowHM = () => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  .format(new Date()).replace(':', '.');

/** Jam ke berapa sekarang; null bila di luar jam pelajaran atau saat istirahat. */
function jamSekarang(hm) {
  const j = state.cfg.jam.find((x) => x.mulai <= hm && hm < x.selesai);
  return j ? j.ke : null;
}

function keteranganWaktu(hm) {
  const { jam, istirahat } = state.cfg;
  if (hm < jam[0].mulai) return `Jam pelajaran belum dimulai (mulai ${jam[0].mulai})`;
  if (hm >= jam[jam.length - 1].selesai) return 'Jam pelajaran hari ini sudah selesai';
  if (istirahat.mulai <= hm && hm < istirahat.selesai) return `Istirahat (${istirahat.mulai}–${istirahat.selesai})`;
  const j = state.cfg.jam.find((x) => x.mulai <= hm && hm < x.selesai);
  return `Jam ke-${j.ke} (${j.mulai}–${j.selesai})`;
}

const jamTxt = (it) => (it.mulai === it.selesai ? `${it.mulai}` : `${it.mulai}–${it.selesai}`);

async function renderStatus() {
  const out = $('#br-status');
  const today = todayStr();
  try {
    const av = await getAv(today, true);
    const hm = nowHM();
    const head = `<div class="mb-3 flex flex-wrap items-baseline gap-x-3"><h2 class="text-lg font-bold">Status laboratorium sekarang</h2>
      <span class="hint">${esc(longDate(today))} · pukul ${hm} WIB</span></div>`;
    if (av.libur) { out.innerHTML = `${head}<p>Libur${av.keterangan ? ': ' + esc(av.keterangan) : ''}.</p>`; return; }
    const ke = jamSekarang(hm);
    const lastKe = state.cfg.jam.find((x) => x.selesai > hm)?.ke ?? 99; // jam berikutnya yang belum selesai
    const cols = state.cfg.labs.map((lab) => {
      const now = ke ? itemAt(av, lab, ke) : null;
      const next = av.terpakai.filter((it) => it.lab === lab && it.mulai > (ke ?? lastKe - 1)).sort((a, b) => a.mulai - b.mulai)[0];
      const status = now
        ? `<p class="slot slot-busy"><b>Dipakai</b>: ${esc(now.kelas || '-')} · ${esc(now.mapel || '')}<br>${esc(now.nama || '')} · jam ke-${jamTxt(now)}</p>`
        : '<p class="slot slot-free"><b>Kosong</b></p>';
      const berikut = next ? `Berikutnya: jam ke-${jamTxt(next)}, ${esc(next.kelas || next.mapel || '')} (${esc(next.nama || '')})` : 'Tidak ada jadwal lagi hari ini.';
      return `<div><h3 class="mb-2 font-semibold">${esc(shortLab(lab))}</h3>${status}<p class="hint mt-2">${berikut}</p></div>`;
    }).join('');
    out.innerHTML = `${head}<p class="mb-3 text-sm font-medium">${esc(keteranganWaktu(hm))}</p><div class="grid gap-4 sm:grid-cols-2">${cols}</div>`;
  } catch (err) {
    out.innerHTML = `<p class="text-red-600 dark:text-red-400">${esc(err.message)}</p>`;
  }
}

async function loadRingkasan() {
  const out = $('#br-out');
  const bulan = $('#br-bulan').value;
  out.innerHTML = `<div class="card">${loader()}</div>`;
  try {
    const s = await apiGet({ action: 'publik', bulan });
    const k = pct(s.sesiTerisi, s.sesiTerjadwal);
    const ks = s.kendalaStatus;
    const tiles = [
      tile('Jurnal masuk', s.totalJurnal, `sesi tercatat selama ${monthLabel(s.bulan)}`),
      tile('Kepatuhan jurnal', k === null ? '–' : `${k}%`, `${s.sesiTerisi} dari ${s.sesiTerjadwal} sesi terjadwal sudah diisi jurnalnya`, k === null ? '' : bar(k)),
      tile('Hari efektif', `${s.hariBerjalan}/${s.hariEfektif}`, 'hari sekolah bulan ini sudah lewat'),
      tile('Perangkat bermasalah', ks.baru + ks.diproses, `${ks.baru} baru · ${ks.diproses} diproses · ${ks.selesaiBulanIni} selesai bulan ini`)
    ].join('');
    const labs = s.perLab.map((l) => {
      const p = pct(l.jamTerpakai, l.jamTersedia);
      return tile(`Pemakaian ${esc(shortLab(l.lab))}`, p === null ? '–' : `${p}%`,
        `${l.jamTerpakai} dari ${l.jamTersedia} jam pelajaran · ${l.sesi} sesi`, p === null ? '' : bar(p));
    }).join('');
    const pc = (s.pcSiap || []).filter((x) => x.total).map((x) => {
      const p = pct(x.baik, x.total);
      return tile(`PC siap pakai · ${esc(shortLab(x.lab))}`, `${x.baik}/${x.total}`, `${x.total - x.baik} PC rusak atau dalam perbaikan`, bar(p));
    }).join('');
    out.innerHTML = `<div class="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">${tiles}</div>
      ${pc ? `<div class="mb-4 grid grid-cols-2 gap-3 sm:gap-4">${pc}</div>` : ''}
      <div class="mb-4 grid gap-4 lg:grid-cols-[1fr_1fr_1.4fr]">${labs}${groupTable('Pemakaian per mapel / keperluan', s.perMapel, 'Mapel')}</div>
      <p class="hint">Semua angka berasal dari jurnal yang diisi pengguna. Persentase pemakaian membandingkan jam pelajaran yang terpakai dengan 9 jam per hari efektif yang sudah lewat.</p>`;
  } catch (err) {
    out.innerHTML = `<div class="card"><p class="text-red-600 dark:text-red-400">${esc(err.message)}</p></div>`;
  }
}

export function initBeranda() {
  $('#br-bulan').value = todayStr().slice(0, 7);
  $('#br-bulan').addEventListener('change', loadRingkasan);
  $('#br-jurnal').addEventListener('click', () => selectTab($('#tab-jurnal')));
  $('#br-pesan').addEventListener('click', () => selectTab($('#tab-pesan')));
  renderStatus();
  loadRingkasan();
  setInterval(renderStatus, 5 * 60 * 1000); // segarkan status tiap 5 menit
}

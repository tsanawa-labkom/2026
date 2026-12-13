// Tab Pesan Lab: permintaan (menunggu persetujuan Ka Lab), status permintaan, dan pembatalan.
import { $, esc, shortLab, shortDate, store, todayStr, toast, loader } from './utils.js?v=202612130748';
import { apiGet } from './api.js?v=202612130748';
import { avCache, minPesan } from './state.js?v=202612130748';
import { submitForm, resetKeep } from './forms.js?v=202612130748';
import { selectTab } from './tabs.js?v=202612130748';
import { loadAv, getAv } from './availability.js?v=202612130748';

const KEY = 'jl_pesanan';
const savedIds = () => { try { return JSON.parse(store.get(KEY) || '[]'); } catch { return []; } };
const saveId = (id) => store.set(KEY, JSON.stringify([id, ...savedIds().filter((x) => x !== id)].slice(0, 10)));

const WARNA = {
  Menunggu: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100',
  Disetujui: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100',
  Ditolak: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100'
};

/** Periksa slot yang dipilih: bila terjadwal, minta konfirmasi bahwa sudah berkoordinasi. */
async function cekSlot() {
  const date = $('#p-tanggal').value, lab = $('#p-lab').value;
  const a = +$('#p-mulai').value, b = +$('#p-selesai').value;
  const box = $('#p-ambil'), cb = $('#p-ambil-cb'), info = $('#p-info');
  box.hidden = true; cb.required = false; info.hidden = true;
  if (!date || !lab || !a) return;
  try {
    const av = await getAv(date);
    const kena = av.terpakai.filter((it) => it.lab === lab && it.mulai <= b && a <= it.selesai);
    const jadwal = kena.filter((it) => it.sumber !== 'Pemesanan');
    const disetujui = kena.filter((it) => it.sumber === 'Pemesanan');
    const tunggu = (av.menunggu || []).filter((it) => it.lab === lab && it.mulai <= b && a <= it.selesai);
    const pesan = [];
    if (disetujui.length) pesan.push(`Slot ini sudah dipesan dan disetujui untuk ${disetujui.map((x) => esc(x.nama)).join(', ')}.`);
    if (tunggu.length) pesan.push(`Sudah ada ${tunggu.length} permintaan lain yang menunggu di slot ini.`);
    if (pesan.length) { info.innerHTML = pesan.join(' '); info.hidden = false; }
    if (jadwal.length) {
      $('#p-ambil-siapa').textContent = jadwal.map((x) => `jam ke-${x.mulai}${x.selesai !== x.mulai ? '–' + x.selesai : ''} ${x.kelas} ${x.mapel} (${x.nama})`).join('; ');
      box.hidden = false; cb.required = true;
    } else {
      cb.checked = false;
    }
  } catch { /* server tetap memeriksa */ }
}

export function prefillPesan(date, lab, ke, ambil = false, sampai = ke) {
  $('#p-tanggal').value = date;
  $('#p-lab').value = lab;
  $('#p-mulai').value = ke;
  $('#p-selesai').value = sampai;
  selectTab($('#tab-pesan'));
  cekSlot().then(() => { if (ambil) $('#p-ambil-cb').focus(); else $('#p-nama').focus(); });
}

export function prefillBatal(id) {
  $('#b-id').value = id;
  $('#batal-box').open = true;
  selectTab($('#tab-pesan'));
  $('#b-nama').focus();
}

async function loadSaya() {
  const out = $('#p-saya');
  const ids = savedIds();
  if (!ids.length) { out.innerHTML = '<p class="hint">Belum ada permintaan dari perangkat ini.</p>'; return; }
  out.innerHTML = loader();
  try {
    const list = await apiGet({ action: 'statusPesan', ids: ids.join(',') });
    const today = todayStr();
    list.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    out.innerHTML = list.length ? `<ul class="divide-y divide-slate-200 dark:divide-slate-700">${list.map((p) => {
      const jam = p.mulai === p.selesai ? p.mulai : `${p.mulai}–${p.selesai}`;
      const batal = (p.status === 'Menunggu' || p.status === 'Disetujui') && p.tanggal >= today
        ? `<button type="button" class="btn btn-ghost btn-sm" data-cancel="${esc(p.id)}">Batalkan</button>` : '';
      return `<li class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
        <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA[p.status] || 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}">${esc(p.status)}</span>
        <span class="font-medium">${esc(shortDate(p.tanggal))}, jam ke-${jam}, ${esc(shortLab(p.lab))}</span>
        <span class="hint">${esc(p.keperluan)} · ${esc(p.id)}</span>
        ${p.catatan ? `<span class="w-full text-sm">Catatan Ka Lab: ${esc(p.catatan)}</span>` : ''}
        <span class="ml-auto">${batal}</span></li>`;
    }).join('')}</ul>` : '<p class="hint">Permintaan tidak ditemukan.</p>';
  } catch (err) {
    out.innerHTML = `<p class="text-red-600 dark:text-red-400">${esc(err.message)}</p>`;
  }
}

export function initPesan() {
  const min = minPesan(todayStr());
  $('#p-tanggal').min = min;
  if ($('#p-tanggal').value < min) $('#p-tanggal').value = min;
  ['#p-tanggal', '#p-lab', '#p-mulai', '#p-selesai'].forEach((s) => $(s).addEventListener('change', cekSlot));
  cekSlot();
  loadSaya();
  $('#p-saya-muat').addEventListener('click', loadSaya);
  $('#p-saya').addEventListener('click', (e) => {
    const c = e.target.closest('[data-cancel]');
    if (c) prefillBatal(c.dataset.cancel);
  });

  $('#f-pesan').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    submitForm(f, 'addPesan', async (d) => {
      avCache.delete($('#p-tanggal').value);
      saveId(d.id);
      const h = $('#p-hasil');
      h.textContent = `Permintaan terkirim dengan ID ${d.id} dan menunggu persetujuan Kepala Lab. Statusnya bisa dilihat di "Permintaan saya".`;
      h.hidden = false;
      resetKeep(f, ['tanggal', 'lab', 'jamMulai', 'jamSelesai', 'nama', 'kelas', 'kode']);
      toast('Permintaan terkirim.');
      cekSlot();
      loadSaya();
      loadAv(true);
    });
  });

  $('#f-batal').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    // Kolom readonly tidak ikut validasi bawaan browser, jadi dicek manual.
    if (!$('#b-id').value) { toast('Pilih pesanan yang akan dibatalkan.', true); return; }
    submitForm(f, 'batalPesan', async () => {
      avCache.clear();
      resetKeep(f, ['nama', 'kode']);
      $('#batal-box').open = false;
      toast('Pesanan dibatalkan.');
      loadSaya();
      loadAv(true);
    });
  });
}

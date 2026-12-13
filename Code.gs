/**
 * Jurnal & Jadwal Laboratorium Komputer
 * MTs An-Nawawi 01 Berjan
 *
 * Backend Google Apps Script. Ditempel di Extensions > Apps Script
 * pada Google Spreadsheet yang dipakai sebagai database.
 *
 * Langkah pertama: jalankan fungsi setup() satu kali dari editor.
 */

// ====== PENGATURAN ======
const LABS = ['Laboratorium Komputer 1', 'Laboratorium Komputer 2'];

const JAM = [
  { ke: 1, mulai: '07.20', selesai: '07.55' },
  { ke: 2, mulai: '07.55', selesai: '08.30' },
  { ke: 3, mulai: '08.30', selesai: '09.05' },
  { ke: 4, mulai: '09.05', selesai: '09.40' },
  { ke: 5, mulai: '10.10', selesai: '10.45' },
  { ke: 6, mulai: '10.45', selesai: '11.20' },
  { ke: 7, mulai: '11.20', selesai: '11.55' },
  { ke: 8, mulai: '11.55', selesai: '12.30' },
  { ke: 9, mulai: '12.30', selesai: '13.05' }
];
const ISTIRAHAT = { setelahJam: 4, mulai: '09.40', selesai: '10.10' };

// Urutan sesuai Date.getDay(): 0 = Ahad
const NAMA_HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_LIBUR = ['Jumat'];
const TZ = 'Asia/Jakarta';

const SH = {
  JADWAL: 'Jadwal',
  PESAN: 'Pemesanan',
  JURNAL: 'Jurnal',
  MASTER: 'Master'
};

const HEADERS = {
  Jadwal: ['Hari', 'Jam Mulai', 'Jam Selesai', 'Lab', 'Kelas', 'Mapel', 'Guru'],
  Pemesanan: ['ID', 'Dibuat', 'Tanggal', 'Lab', 'Jam Mulai', 'Jam Selesai', 'Nama', 'Kelas', 'Keperluan', 'Status'],
  Jurnal: ['ID', 'Dibuat', 'Tanggal', 'Lab', 'Jam Mulai', 'Jam Selesai', 'Nama', 'Jabatan', 'Kelas', 'Mapel/Keperluan',
           'Kegiatan', 'Jumlah Pengguna', 'PC Dipakai', 'Kondisi', 'Kendala'],
  Master: ['Nama Guru/Karyawan', 'Kelas']
};

// ====== SETUP (jalankan sekali) ======
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(HEADERS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(HEADERS[name]);
      sh.getRange(1, 1, 1, HEADERS[name].length).setFontWeight('bold').setBackground('#e8eef7');
      sh.setFrozenRows(1);
    }
  });
  // Kolom tanggal disimpan sebagai teks (yyyy-mm-dd) agar tidak bergeser zona waktu.
  ss.getSheetByName(SH.PESAN).getRange('C:C').setNumberFormat('@');
  ss.getSheetByName(SH.JURNAL).getRange('C:C').setNumberFormat('@');

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('KODE_AKSES')) props.setProperty('KODE_AKSES', 'labkom2026');
  Logger.log('Setup selesai. Kode akses saat ini: ' + props.getProperty('KODE_AKSES') +
             ' (ubah di Project Settings > Script Properties).');
}

// ====== ROUTER ======
function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    switch (p.action) {
      case 'config':       return out_({ ok: true, data: getConfig_() });
      case 'availability': return out_({ ok: true, data: getAvailability_(p.date) });
      case 'week':         return out_({ ok: true, data: getWeek_(p.date) });
      case 'jurnal':       return out_({ ok: true, data: listJurnal_(p.from, p.to) });
      default:             return out_({ ok: false, error: 'Aksi tidak dikenal.' });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: 'Data tidak valid.' });
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return out_({ ok: false, error: 'Server sibuk, coba lagi sebentar.' });
  try {
    checkKode_(body.kode);
    switch (body.action) {
      case 'addJurnal': return out_({ ok: true, data: addJurnal_(body) });
      case 'addPesan':  return out_({ ok: true, data: addPesan_(body) });
      case 'batalPesan': return out_({ ok: true, data: batalPesan_(body) });
      default:          return out_({ ok: false, error: 'Aksi tidak dikenal.' });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ====== BACA DATA ======
function getConfig_() {
  const master = rows_(SH.MASTER);
  return {
    labs: LABS,
    jam: JAM,
    istirahat: ISTIRAHAT,
    hariLibur: HARI_LIBUR,
    nama: unique_(master.map(function (r) { return r[0]; })),
    kelas: unique_(master.map(function (r) { return r[1]; }))
  };
}

/** Semua pemakaian (jadwal tetap + pemesanan aktif + jurnal) pada satu tanggal. */
function getAvailability_(dateStr) {
  const date = parseDate_(dateStr);
  const hari = hariOf_(date);
  const result = { tanggal: dateStr, hari: hari, libur: HARI_LIBUR.indexOf(hari) >= 0, terpakai: [], jurnal: [] };
  if (result.libur) return result;

  rows_(SH.JADWAL).forEach(function (r) {
    if (normHari_(r[0]) !== hari) return;
    const it = slot_(r[3], r[1], r[2]);
    if (!it) return;
    it.kelas = str_(r[4]); it.mapel = str_(r[5]); it.nama = str_(r[6]); it.sumber = 'Jadwal tetap';
    result.terpakai.push(it);
  });

  rows_(SH.PESAN).forEach(function (r) {
    if (dateText_(r[2]) !== dateStr || str_(r[9]) !== 'Aktif') return;
    const it = slot_(r[3], r[4], r[5]);
    if (!it) return;
    it.id = str_(r[0]); it.nama = str_(r[6]); it.kelas = str_(r[7]); it.mapel = str_(r[8]); it.sumber = 'Pemesanan';
    result.terpakai.push(it);
  });

  rows_(SH.JURNAL).forEach(function (r) {
    if (dateText_(r[2]) !== dateStr) return;
    const it = slot_(r[3], r[4], r[5]);
    if (!it) return;
    it.nama = str_(r[6]); it.kelas = str_(r[8]); it.mapel = str_(r[9]);
    result.jurnal.push(it);
  });
  return result;
}

/** Ketersediaan 6 hari sekolah (Sabtu s.d. Kamis) pada pekan yang memuat tanggal itu. */
function getWeek_(dateStr) {
  const d = parseDate_(dateStr);
  // Mundur ke hari Sabtu terdekat (pekan sekolah dimulai Sabtu).
  const back = (d.getDay() + 1) % 7;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const di = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const s = fmt_(di);
    if (HARI_LIBUR.indexOf(hariOf_(di)) >= 0) continue;
    days.push(getAvailability_(s));
  }
  return days;
}

function listJurnal_(from, to) {
  const f = from ? fmt_(parseDate_(from)) : '0000-00-00';
  const t = to ? fmt_(parseDate_(to)) : '9999-99-99';
  const h = HEADERS.Jurnal;
  return rows_(SH.JURNAL)
    .filter(function (r) { const d = dateText_(r[2]); return d >= f && d <= t; })
    .map(function (r) {
      const o = {};
      h.forEach(function (k, i) { o[k] = (i === 2) ? dateText_(r[i]) : (r[i] instanceof Date ? r[i].toISOString() : r[i]); });
      return o;
    })
    .sort(function (a, b) { return (b.Tanggal + b['Jam Mulai']).localeCompare(a.Tanggal + a['Jam Mulai']); })
    .slice(0, 300);
}

// ====== TULIS DATA ======
function addJurnal_(b) {
  const tanggal = fmt_(parseDate_(b.tanggal));
  const s = validSlot_(b.lab, b.jamMulai, b.jamSelesai);
  req_(b.nama, 'Nama');
  req_(b.kegiatan, 'Kegiatan');
  const kondisi = b.kondisi === 'Ada kendala' ? 'Ada kendala' : 'Baik';
  if (kondisi === 'Ada kendala') req_(b.kendala, 'Uraian kendala');

  const id = newId_('J');
  sheet_(SH.JURNAL).appendRow([
    id, new Date(), tanggal, s.lab, s.mulai, s.selesai,
    clean_(b.nama), clean_(b.jabatan), clean_(b.kelas), clean_(b.mapel), clean_(b.kegiatan),
    toInt_(b.jumlah), toInt_(b.pc), kondisi, clean_(b.kendala)
  ]);
  return { id: id };
}

function addPesan_(b) {
  const tanggal = fmt_(parseDate_(b.tanggal));
  const s = validSlot_(b.lab, b.jamMulai, b.jamSelesai);
  req_(b.nama, 'Nama');
  req_(b.keperluan, 'Keperluan');

  const today = fmt_(new Date());
  if (tanggal < today) throw new Error('Tanggal sudah lewat.');
  const av = getAvailability_(tanggal);
  if (av.libur) throw new Error('Hari ' + av.hari + ' libur.');

  const bentrok = av.terpakai.filter(function (it) {
    return it.lab === s.lab && it.mulai <= s.selesai && s.mulai <= it.selesai;
  });
  if (bentrok.length) {
    const x = bentrok[0];
    throw new Error('Bentrok dengan ' + x.sumber.toLowerCase() + ': jam ke-' + x.mulai +
      (x.selesai !== x.mulai ? '–' + x.selesai : '') + ' (' + [x.kelas, x.nama].filter(String).join(', ') + ').');
  }

  const id = newId_('P');
  sheet_(SH.PESAN).appendRow([
    id, new Date(), tanggal, s.lab, s.mulai, s.selesai,
    clean_(b.nama), clean_(b.kelas), clean_(b.keperluan), 'Aktif'
  ]);
  return { id: id };
}

function batalPesan_(b) {
  req_(b.id, 'ID pemesanan');
  req_(b.nama, 'Nama');
  const sh = sheet_(SH.PESAN);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (str_(data[i][0]) === String(b.id)) {
      if (str_(data[i][6]).toLowerCase() !== String(b.nama).trim().toLowerCase())
        throw new Error('Nama tidak sama dengan nama pemesan.');
      sh.getRange(i + 1, 10).setValue('Dibatalkan');
      return { id: b.id };
    }
  }
  throw new Error('ID pemesanan tidak ditemukan.');
}

// ====== UTIL ======
function checkKode_(kode) {
  const k = PropertiesService.getScriptProperties().getProperty('KODE_AKSES');
  if (k && String(kode || '').trim() !== k) throw new Error('Kode akses salah.');
}

function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Sheet "' + name + '" belum ada. Jalankan setup().');
  return sh;
}

function rows_(name) {
  const sh = sheet_(name);
  const v = sh.getDataRange().getValues();
  v.shift();
  return v.filter(function (r) { return r.some(function (c) { return c !== ''; }); });
}

function slot_(lab, a, b) {
  const l = normLab_(lab);
  const m = parseInt(a, 10), s = parseInt(b || a, 10);
  if (!l || !(m >= 1 && m <= 9) || !(s >= m && s <= 9)) return null;
  return { lab: l, mulai: m, selesai: s };
}

function validSlot_(lab, a, b) {
  const s = slot_(lab, a, b);
  if (!s) throw new Error('Lab atau jam tidak valid.');
  return s;
}

function normLab_(v) {
  // Menerima "Laboratorium Komputer 2", "Lab Kom 2", "Lab 2", atau "2".
  const t = String(v || '');
  if (t.indexOf('2') >= 0) return LABS[1];
  if (t.indexOf('1') >= 0) return LABS[0];
  return '';
}

function normHari_(v) {
  let t = String(v || '').trim().toLowerCase();
  if (t === 'minggu') t = 'ahad';
  for (let i = 0; i < NAMA_HARI.length; i++) if (NAMA_HARI[i].toLowerCase() === t) return NAMA_HARI[i];
  return '';
}

function parseDate_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) throw new Error('Format tanggal harus yyyy-mm-dd.');
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  if (d.getMonth() !== +m[2] - 1) throw new Error('Tanggal tidak valid.');
  return d;
}

function newId_(prefix) {
  return prefix + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Utilities.getUuid().slice(0, 3).toUpperCase();
}
function hariOf_(d) { return NAMA_HARI[d.getDay()]; }
function fmt_(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function dateText_(v) { return v instanceof Date ? fmt_(v) : String(v || '').trim(); }
function str_(v) { return String(v == null ? '' : v).trim(); }
function req_(v, label) { if (!str_(v)) throw new Error(label + ' wajib diisi.'); }
function toInt_(v) { const n = parseInt(v, 10); return isNaN(n) || n < 0 ? '' : n; }
function unique_(arr) {
  const seen = {};
  return arr.map(str_).filter(function (x) { if (!x || seen[x]) return false; seen[x] = 1; return true; });
}
/** Potong panjang dan cegah teks dibaca sebagai rumus oleh Sheets. */
function clean_(v) {
  let s = str_(v).slice(0, 500);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

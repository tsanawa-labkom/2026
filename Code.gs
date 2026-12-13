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
  MASTER: 'Master',
  LIBUR: 'Libur'
};

const HEADERS = {
  Jadwal: ['Hari', 'Jam Mulai', 'Jam Selesai', 'Lab', 'Kelas', 'Mapel', 'Guru'],
  Pemesanan: ['ID', 'Dibuat', 'Tanggal', 'Lab', 'Jam Mulai', 'Jam Selesai', 'Nama', 'Kelas', 'Keperluan', 'Status'],
  Jurnal: ['ID', 'Dibuat', 'Tanggal', 'Lab', 'Jam Mulai', 'Jam Selesai', 'Nama', 'Jabatan', 'Kelas', 'Mapel/Keperluan',
           'Kegiatan', 'Jumlah Pengguna', 'PC Dipakai', 'Kondisi', 'Kendala',
           'Status Tindak Lanjut', 'Catatan Tindak Lanjut', 'Tanggal Selesai'],
  Master: ['Nama Guru/Karyawan', 'Kelas'],
  Libur: ['Tanggal', 'Sampai (opsional)', 'Keterangan']
};
const STATUS_TL = ['Baru', 'Diproses', 'Selesai'];

// ====== SETUP (jalankan sekali) ======
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(HEADERS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const h = HEADERS[name];
    if (sh.getLastRow() === 0) {
      sh.appendRow(h);
      sh.setFrozenRows(1);
    } else {
      // Lengkapi kolom baru pada sheet lama tanpa mengubah data yang sudah ada.
      const cur = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0];
      for (let i = 0; i < h.length; i++) if (!str_(cur[i])) sh.getRange(1, i + 1).setValue(h[i]);
    }
    sh.getRange(1, 1, 1, h.length).setFontWeight('bold').setBackground('#e8eef7');
  });
  ss.getSheetByName(SH.LIBUR).getRange('A:B').setNumberFormat('@');
  // Kolom tanggal disimpan sebagai teks (yyyy-mm-dd) agar tidak bergeser zona waktu.
  ss.getSheetByName(SH.PESAN).getRange('C:C').setNumberFormat('@');
  ss.getSheetByName(SH.JURNAL).getRange('C:C').setNumberFormat('@');

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('KODE_AKSES')) props.setProperty('KODE_AKSES', 'labkom2026');
  if (!props.getProperty('KODE_ADMIN')) props.setProperty('KODE_ADMIN', Utilities.getUuid().slice(0, 12));
  Logger.log('Setup selesai. Kode akses guru: ' + props.getProperty('KODE_AKSES') +
             ' | Kode admin: ' + props.getProperty('KODE_ADMIN') +
             ' (keduanya bisa diubah di Project Settings > Script Properties).');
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
      case 'publik':       return out_({ ok: true, data: publicSummary_(p.bulan) });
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
    if (String(body.action || '').indexOf('admin') === 0) return out_({ ok: true, data: adminRoute_(body) });
    checkKode_(body.kode);
    switch (body.action) {
      case 'addJurnal': return out_({ ok: true, data: addJurnal_(body) });
      case 'addPesan':  return out_({ ok: true, data: addPesan_(body) });
      case 'batalPesan': return out_({ ok: true, data: batalPesan_(body) });
      default:          return out_({ ok: false, error: 'Aksi tidak dikenal.' });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err), code: err.code || '' });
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
  const result = { tanggal: dateStr, hari: hari, libur: HARI_LIBUR.indexOf(hari) >= 0, keterangan: '', terpakai: [], jurnal: [] };
  if (!result.libur) {
    const ket = liburOf_(dateStr, liburList_());
    if (ket !== null) { result.libur = true; result.keterangan = ket; }
  }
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
    toInt_(b.jumlah), toInt_(b.pc), kondisi, clean_(b.kendala),
    kondisi === 'Ada kendala' ? 'Baru' : '', '', ''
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
  if (av.libur) throw new Error('Tanggal itu libur' + (av.keterangan ? ' (' + av.keterangan + ')' : ' (' + av.hari + ')') + '.');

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


// ====== LIBUR ======
/** Daftar libur dari sheet Libur: satu tanggal, atau rentang Tanggal s.d. Sampai. */
function liburList_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SH.LIBUR);
  if (!sh) return [];
  return rows_(SH.LIBUR).map(function (r) {
    const dari = dateText_(r[0]);
    const sampai = dateText_(r[1]) || dari;
    return { dari: dari, sampai: sampai < dari ? dari : sampai, ket: str_(r[2]) };
  }).filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x.dari); });
}
/** Keterangan libur untuk tanggal itu, atau null bila bukan libur. */
function liburOf_(ds, list) {
  for (let i = 0; i < list.length; i++) if (ds >= list[i].dari && ds <= list[i].sampai) return list[i].ket || 'Libur';
  return null;
}

// ====== ADMIN ======
const ADMIN_SESI_DETIK = 6 * 60 * 60;
const ADMIN_MAKS_GAGAL = 5;
const ADMIN_KUNCI_DETIK = 15 * 60;

function adminRoute_(b) {
  if (b.action === 'adminLogin') return adminLogin_(b);
  requireAdmin_(b.token);
  switch (b.action) {
    case 'adminLogout':      CacheService.getScriptCache().remove('adm_' + b.token); return {};
    case 'adminSummary':     return adminSummary_(b);
    case 'adminKendala':     return adminKendala_(b);
    case 'adminUpdKendala':  return adminUpdKendala_(b);
    case 'adminPesanan':     return adminPesanan_(b);
    case 'adminBatalPesan':  return adminBatalPesan_(b);
    case 'adminSetKode':     return adminSetKode_(b);
    default: throw new Error('Aksi admin tidak dikenal.');
  }
}

function adminLogin_(b) {
  const cache = CacheService.getScriptCache();
  const gagal = parseInt(cache.get('adm_gagal') || '0', 10);
  if (gagal >= ADMIN_MAKS_GAGAL) throw new Error('Terlalu banyak percobaan salah. Coba lagi 15 menit lagi.');
  const k = PropertiesService.getScriptProperties().getProperty('KODE_ADMIN');
  if (!k) throw new Error('Kode admin belum diatur. Jalankan setup() dari editor Apps Script.');
  if (String(b.kode || '') !== k) {
    cache.put('adm_gagal', String(gagal + 1), ADMIN_KUNCI_DETIK);
    throw new Error('Kode admin salah. Sisa percobaan: ' + (ADMIN_MAKS_GAGAL - gagal - 1) + '.');
  }
  cache.remove('adm_gagal');
  const token = Utilities.getUuid();
  cache.put('adm_' + token, '1', ADMIN_SESI_DETIK);
  return { token: token };
}

function requireAdmin_(token) {
  if (!token || !CacheService.getScriptCache().get('adm_' + token)) {
    const e = new Error('Sesi admin berakhir. Silakan masuk lagi.');
    e.code = 'AUTH';
    throw e;
  }
}

function jamCount_(s) { return s.selesai - s.mulai + 1; }
function overlap_(a, b) { return a.lab === b.lab && a.mulai <= b.selesai && b.mulai <= a.selesai; }

function readJurnal_() {
  return rows_(SH.JURNAL).map(function (r) {
    const s = slot_(r[3], r[4], r[5]);
    if (!s) return null;
    const kendala = str_(r[13]) === 'Ada kendala';
    return {
      id: str_(r[0]), tanggal: dateText_(r[2]), lab: s.lab, mulai: s.mulai, selesai: s.selesai,
      nama: str_(r[6]), kelas: str_(r[8]), mapel: str_(r[9]), kegiatan: str_(r[10]),
      kondisi: kendala ? 'Ada kendala' : 'Baik', kendala: str_(r[14]),
      status: kendala ? (str_(r[15]) || 'Baru') : '', catatan: str_(r[16]), selesaiPada: dateText_(r[17])
    };
  }).filter(Boolean);
}

/** Ringkasan satu bulan: kepatuhan jurnal, jurnal belum diisi, pemakaian per lab, mapel, dan pengguna. */
function adminSummary_(b) { return buildSummary_(b.bulan); }

/** Versi publik: hanya angka gabungan, tanpa rincian per guru dan tanpa daftar yang belum mengisi. */
function publicSummary_(bulan) {
  const s = buildSummary_(bulan);
  return {
    bulan: s.bulan, hariEfektif: s.hariEfektif, hariBerjalan: s.hariBerjalan,
    sesiTerjadwal: s.sesiTerjadwal, sesiTerisi: s.sesiTerisi, totalJurnal: s.totalJurnal,
    perLab: s.perLab, perMapel: s.perMapel, kendalaBulanIni: s.kendalaBulanIni, kendalaStatus: s.kendalaStatus
  };
}

function buildSummary_(bulanStr) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(bulanStr || ''));
  if (!m) throw new Error('Format bulan harus yyyy-mm.');
  const y = +m[1], mo = +m[2] - 1;
  const now = new Date();
  const today = fmt_(now);
  const nowHM = Utilities.formatDate(now, TZ, 'HH.mm');
  const libur = liburList_();

  const jadwal = rows_(SH.JADWAL).map(function (r) {
    const s = slot_(r[3], r[1], r[2]);
    return s && normHari_(r[0]) ? { hari: normHari_(r[0]), lab: s.lab, mulai: s.mulai, selesai: s.selesai,
      kelas: str_(r[4]), mapel: str_(r[5]), nama: str_(r[6]), sumber: 'Jadwal tetap' } : null;
  }).filter(Boolean);
  const pesan = rows_(SH.PESAN).filter(function (r) { return str_(r[9]) === 'Aktif'; }).map(function (r) {
    const s = slot_(r[3], r[4], r[5]);
    return s ? { tanggal: dateText_(r[2]), lab: s.lab, mulai: s.mulai, selesai: s.selesai,
      nama: str_(r[6]), kelas: str_(r[7]), mapel: str_(r[8]), sumber: 'Pemesanan', id: str_(r[0]) } : null;
  }).filter(Boolean);
  const jurnal = readJurnal_();

  // Hari efektif dalam bulan itu
  const hariEfektif = [], hariBerjalan = [];
  for (let d = new Date(y, mo, 1); d.getMonth() === mo; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const ds = fmt_(d);
    if (HARI_LIBUR.indexOf(hariOf_(d)) >= 0 || liburOf_(ds, libur) !== null) continue;
    hariEfektif.push({ ds: ds, hari: hariOf_(d) });
    if (ds <= today) hariBerjalan.push({ ds: ds, hari: hariOf_(d) });
  }

  // Jurnal per tanggal untuk pencocokan cepat
  const jurnalByDate = {};
  jurnal.forEach(function (j) { (jurnalByDate[j.tanggal] = jurnalByDate[j.tanggal] || []).push(j); });

  let terjadwal = 0, terisi = 0;
  const belumIsi = [];
  hariBerjalan.forEach(function (h) {
    const rencana = jadwal.filter(function (x) { return x.hari === h.hari; })
      .concat(pesan.filter(function (x) { return x.tanggal === h.ds; }));
    rencana.forEach(function (p) {
      // Sesi hari ini yang belum selesai belum dihitung
      if (h.ds === today && JAM[p.selesai - 1].selesai > nowHM) return;
      terjadwal++;
      const ada = (jurnalByDate[h.ds] || []).some(function (j) { return overlap_(j, p); });
      if (ada) { terisi++; return; }
      belumIsi.push({ tanggal: h.ds, hari: h.hari, lab: p.lab, mulai: p.mulai, selesai: p.selesai,
        kelas: p.kelas, mapel: p.mapel, nama: p.nama, sumber: p.sumber });
    });
  });
  belumIsi.sort(function (a, b2) { return b2.tanggal.localeCompare(a.tanggal) || a.mulai - b2.mulai || a.lab.localeCompare(b2.lab); });

  // Pemakaian nyata dari jurnal bulan ini (jam yang sama di lab yang sama dihitung sekali)
  const prefix = m[1] + '-' + m[2];
  const jb = jurnal.filter(function (j) { return j.tanggal.indexOf(prefix) === 0; });
  const perLab = LABS.map(function (lab) {
    const jam = {};
    let sesi = 0;
    jb.forEach(function (j) {
      if (j.lab !== lab) return;
      sesi++;
      for (let k = j.mulai; k <= j.selesai; k++) jam[j.tanggal + '|' + k] = 1;
    });
    return { lab: lab, sesi: sesi, jamTerpakai: Object.keys(jam).length, jamTersedia: hariBerjalan.length * JAM.length };
  });

  function group(key) {
    const g = {};
    jb.forEach(function (j) {
      const k = j[key] || '(tanpa keterangan)';
      g[k] = g[k] || { nama: k, sesi: 0, jam: 0 };
      g[k].sesi++;
      g[k].jam += jamCount_(j);
    });
    return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b2) { return b2.jam - a.jam || a.nama.localeCompare(b2.nama); });
  }

  return {
    bulan: prefix,
    hariEfektif: hariEfektif.length,
    hariBerjalan: hariBerjalan.length,
    sesiTerjadwal: terjadwal,
    sesiTerisi: terisi,
    belumIsi: belumIsi,
    totalJurnal: jb.length,
    perLab: perLab,
    perMapel: group('mapel'),
    perPengguna: group('nama'),
    kendalaBulanIni: jb.filter(function (j) { return j.kondisi === 'Ada kendala'; }).length,
    kendalaTerbuka: jurnal.filter(function (j) { return j.status === 'Baru' || j.status === 'Diproses'; }).length,
    kendalaStatus: {
      baru: jurnal.filter(function (j) { return j.status === 'Baru'; }).length,
      diproses: jurnal.filter(function (j) { return j.status === 'Diproses'; }).length,
      selesaiBulanIni: jb.filter(function (j) { return j.status === 'Selesai'; }).length
    }
  };
}

function adminKendala_(b) {
  const semua = b.filter === 'semua';
  return readJurnal_()
    .filter(function (j) { return j.kondisi === 'Ada kendala' && (semua || j.status !== 'Selesai'); })
    .sort(function (a, b2) { return (b2.tanggal + b2.id).localeCompare(a.tanggal + a.id); })
    .slice(0, 300);
}

function adminUpdKendala_(b) {
  req_(b.id, 'ID jurnal');
  if (STATUS_TL.indexOf(b.status) < 0) throw new Error('Status tidak valid.');
  const sh = sheet_(SH.JURNAL);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (str_(data[i][0]) !== String(b.id)) continue;
    if (str_(data[i][13]) !== 'Ada kendala') throw new Error('Jurnal ini tidak mencatat kendala.');
    sh.getRange(i + 1, 16, 1, 3).setValues([[b.status, clean_(b.catatan), b.status === 'Selesai' ? fmt_(new Date()) : '']]);
    return { id: b.id };
  }
  throw new Error('ID jurnal tidak ditemukan.');
}

function adminPesanan_(b) {
  const from = b.from ? fmt_(parseDate_(b.from)) : '0000-00-00';
  return rows_(SH.PESAN).map(function (r) {
    return { id: str_(r[0]), tanggal: dateText_(r[2]), lab: normLab_(r[3]), mulai: parseInt(r[4], 10), selesai: parseInt(r[5], 10),
      nama: str_(r[6]), kelas: str_(r[7]), keperluan: str_(r[8]), status: str_(r[9]) };
  }).filter(function (p) { return p.tanggal >= from; })
    .sort(function (a, b2) { return a.tanggal.localeCompare(b2.tanggal) || a.mulai - b2.mulai; })
    .slice(0, 300);
}

function adminBatalPesan_(b) {
  req_(b.id, 'ID pemesanan');
  const sh = sheet_(SH.PESAN);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (str_(data[i][0]) !== String(b.id)) continue;
    sh.getRange(i + 1, 10).setValue('Dibatalkan admin');
    return { id: b.id };
  }
  throw new Error('ID pemesanan tidak ditemukan.');
}

function adminSetKode_(b) {
  const props = PropertiesService.getScriptProperties();
  const jenis = b.jenis === 'admin' ? 'KODE_ADMIN' : 'KODE_AKSES';
  const baru = String(b.kodeBaru || '').trim();
  if (baru.length < 6 || /\s/.test(baru)) throw new Error('Kode baru minimal 6 karakter tanpa spasi.');
  if (jenis === 'KODE_ADMIN' && String(b.kodeLama || '') !== props.getProperty('KODE_ADMIN'))
    throw new Error('Kode admin lama salah.');
  props.setProperty(jenis, baru);
  return { jenis: jenis };
}

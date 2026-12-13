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
  LIBUR: 'Libur',
  INV: 'Inventaris'
};

const HEADERS = {
  Jadwal: ['Hari', 'Jam Mulai', 'Jam Selesai', 'Lab', 'Kelas', 'Mapel', 'Guru', 'Berlaku Mulai'],
  Pemesanan: ['ID', 'Dibuat', 'Tanggal', 'Lab', 'Jam Mulai', 'Jam Selesai', 'Nama', 'Kelas', 'Keperluan', 'Status',
              'Menggantikan Jadwal', 'Catatan Admin', 'Diputuskan'],
  Jurnal: ['ID', 'Dibuat', 'Tanggal', 'Lab', 'Jam Mulai', 'Jam Selesai', 'Nama', 'Jabatan', 'Kelas', 'Mapel/Keperluan',
           'Kegiatan', 'Jumlah Pengguna', 'PC Dipakai', 'Kondisi', 'Kendala',
           'Status Tindak Lanjut', 'Catatan Tindak Lanjut', 'Tanggal Selesai'],
  Master: ['Nama Guru/Karyawan', 'Kelas'],
  Libur: ['Tanggal', 'Sampai (opsional)', 'Keterangan'],
  Inventaris: ['ID', 'Lab', 'Kategori', 'Nama Barang', 'Nomor Unit', 'Jumlah', 'Baik', 'Rusak', 'Perbaikan',
               'Merek/Spesifikasi', 'Tahun Pengadaan', 'Sumber Dana', 'Kode Inventaris', 'Catatan Perbaikan',
               'Tanggal Perbaikan', 'Diperbarui']
};
const STATUS_TL = ['Baru', 'Diproses', 'Selesai'];
// SOP Penggunaan: pemakaian di luar jadwal diajukan paling lambat 1 hari sebelumnya.
const MIN_HARI_PESAN = 1;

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
  ss.getSheetByName(SH.JADWAL).getRange('H:H').setNumberFormat('@');
  ss.getSheetByName(SH.INV).getRange('E:E').setNumberFormat('@');
  ss.getSheetByName(SH.INV).getRange('O:O').setNumberFormat('@');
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
      case 'statusPesan':  return out_({ ok: true, data: statusPesan_(p.ids) });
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
    minHariPesan: MIN_HARI_PESAN,
    nama: unique_(master.map(function (r) { return r[0]; })),
    kelas: unique_(master.map(function (r) { return r[1]; }))
  };
}

/** Semua pemakaian (jadwal yang berlaku + pesanan disetujui + jurnal) pada satu tanggal. */
function getAvailability_(dateStr, ctx) {
  ctx = ctx || loadCtx_();
  const date = parseDate_(dateStr);
  const hari = hariOf_(date);
  const result = { tanggal: dateStr, hari: hari, libur: HARI_LIBUR.indexOf(hari) >= 0, keterangan: '',
                   terpakai: [], menunggu: [], jurnal: [] };
  if (!result.libur) {
    const ket = liburOf_(dateStr, ctx.libur);
    if (ket !== null) { result.libur = true; result.keterangan = ket; }
  }
  if (result.libur) return result;

  result.terpakai = planFor_(dateStr, ctx);
  result.menunggu = ctx.pesanan.filter(function (p) { return p.tanggal === dateStr && p.status === 'Menunggu'; })
    .map(function (p) { return { id: p.id, lab: p.lab, mulai: p.mulai, selesai: p.selesai, nama: p.nama, kelas: p.kelas, mapel: p.keperluan }; });
  result.jurnal = ctx.jurnal.filter(function (j) { return j.tanggal === dateStr; })
    .map(function (j) { return { lab: j.lab, mulai: j.mulai, selesai: j.selesai, nama: j.nama, kelas: j.kelas, mapel: j.mapel }; });
  return result;
}

/** Ketersediaan 6 hari sekolah (Sabtu s.d. Kamis) pada pekan yang memuat tanggal itu. */
function getWeek_(dateStr) {
  const d = parseDate_(dateStr);
  // Mundur ke hari Sabtu terdekat (pekan sekolah dimulai Sabtu).
  const back = (d.getDay() + 1) % 7;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  const days = [];
  const ctx = loadCtx_();
  for (let i = 0; i < 7; i++) {
    const di = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const s = fmt_(di);
    if (HARI_LIBUR.indexOf(hariOf_(di)) >= 0) continue;
    days.push(getAvailability_(s, ctx));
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

  const minDate = fmt_(addDays_(new Date(), MIN_HARI_PESAN));
  if (tanggal < minDate) throw new Error('Sesuai SOP, permintaan diajukan paling lambat ' + MIN_HARI_PESAN + ' hari sebelumnya. Tanggal paling cepat: ' + minDate + '.');
  const ctx = loadCtx_();
  const av = getAvailability_(tanggal, ctx);
  if (av.libur) throw new Error('Tanggal itu libur' + (av.keterangan ? ' (' + av.keterangan + ')' : ' (' + av.hari + ')') + '.');

  const bentrok = av.terpakai.filter(function (it) { return overlap_(it, s); });
  const pesanan = bentrok.filter(function (it) { return it.sumber === 'Pemesanan'; });
  if (pesanan.length) throw new Error('Bentrok dengan pesanan yang sudah disetujui: ' + desc_(pesanan[0]) + '.');
  let ganti = '';
  if (bentrok.length) {
    if (String(b.ambilJadwal) !== '1')
      throw new Error('Slot ini terjadwal untuk ' + bentrok.map(desc_).join('; ') + '. Centang permintaan slot terjadwal bila sudah berkoordinasi.');
    ganti = bentrok.map(desc_).join('; ');
  }

  const id = newId_('P');
  sheet_(SH.PESAN).appendRow([
    id, new Date(), tanggal, s.lab, s.mulai, s.selesai,
    clean_(b.nama), clean_(b.kelas), clean_(b.keperluan), 'Menunggu', ganti, '', ''
  ]);
  return { id: id, status: 'Menunggu' };
}

function batalPesan_(b) {
  req_(b.id, 'ID pemesanan');
  req_(b.nama, 'Nama');
  const sh = sheet_(SH.PESAN);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (str_(data[i][0]) !== String(b.id)) continue;
    if (str_(data[i][6]).toLowerCase() !== String(b.nama).trim().toLowerCase())
      throw new Error('Nama tidak sama dengan nama pemesan.');
    const st = normStatus_(data[i][9]);
    if (st !== 'Menunggu' && st !== 'Disetujui') throw new Error('Pesanan ini sudah ' + st.toLowerCase() + '.');
    sh.getRange(i + 1, 10).setValue('Dibatalkan');
    return { id: b.id };
  }
  throw new Error('ID pemesanan tidak ditemukan.');
}

/** Status beberapa pesanan sekaligus (ID dipisah koma), untuk pemesan memantau permintaannya. */
function statusPesan_(ids) {
  const want = String(ids || '').split(',').map(str_).filter(String).slice(0, 10);
  return loadPesanan_().filter(function (p) { return want.indexOf(p.id) >= 0; }).map(function (p) {
    return { id: p.id, tanggal: p.tanggal, lab: p.lab, mulai: p.mulai, selesai: p.selesai, keperluan: p.keperluan,
             status: p.status, catatan: p.catatanAdmin, menggantikan: p.ganti };
  });
}

// ====== RENCANA PEMAKAIAN ======
/** Muat semua data yang dibutuhkan sekali per permintaan. */
function loadCtx_() {
  return { jadwal: loadJadwal_(), pesanan: loadPesanan_(), jurnal: readJurnal_(), libur: liburList_() };
}

/** Baris jadwal beserta versinya. Kolom Berlaku Mulai kosong = versi paling awal. */
function loadJadwal_() {
  const rows = rows_(SH.JADWAL).map(function (r) {
    const s = slot_(r[3], r[1], r[2]);
    const hari = normHari_(r[0]);
    if (!s || !hari) return null;
    return { versi: dateText_(r[7]), hari: hari, lab: s.lab, mulai: s.mulai, selesai: s.selesai,
             kelas: str_(r[4]), mapel: str_(r[5]), nama: str_(r[6]), sumber: 'Jadwal tetap' };
  }).filter(Boolean);
  const versi = unique_(rows.map(function (r) { return r.versi || '0000-00-00'; })).sort();
  return { rows: rows, versi: versi };
}

/** Versi jadwal yang berlaku pada tanggal itu (null = belum ada versi yang berlaku). */
function versiPada_(ds, jadwal) {
  let v = null;
  jadwal.versi.forEach(function (x) { if (x <= ds) v = x; });
  return v;
}

function normStatus_(v) {
  const t = str_(v);
  return t === 'Aktif' ? 'Disetujui' : t; // data lama sebelum ada persetujuan
}

function loadPesanan_() {
  return rows_(SH.PESAN).map(function (r) {
    const s = slot_(r[3], r[4], r[5]);
    if (!s) return null;
    return { id: str_(r[0]), dibuat: r[1] instanceof Date ? fmt_(r[1]) : str_(r[1]), tanggal: dateText_(r[2]),
             lab: s.lab, mulai: s.mulai, selesai: s.selesai, nama: str_(r[6]), kelas: str_(r[7]), keperluan: str_(r[8]),
             status: normStatus_(r[9]), ganti: str_(r[10]), catatanAdmin: str_(r[11]), diputuskan: dateText_(r[12]) };
  }).filter(Boolean);
}

/** Rencana pemakaian satu tanggal: jadwal versi berlaku, lalu pesanan disetujui menggantikan slot yang bertumpuk. */
function planFor_(ds, ctx) {
  const hari = hariOf_(parseDate_(ds));
  const v = versiPada_(ds, ctx.jadwal);
  const disetujui = ctx.pesanan.filter(function (p) { return p.tanggal === ds && p.status === 'Disetujui'; })
    .map(function (p) {
      return { id: p.id, lab: p.lab, mulai: p.mulai, selesai: p.selesai, nama: p.nama, kelas: p.kelas,
               mapel: p.keperluan, sumber: 'Pemesanan', menggantikan: p.ganti };
    });
  const jadwal = [];
  if (v !== null) ctx.jadwal.rows.forEach(function (r) {
    if ((r.versi || '0000-00-00') !== v || r.hari !== hari) return;
    // Jam yang diambil pesanan disetujui dilepas; sisa jam jadwal tetap berlaku
    let seg = null;
    for (let k = r.mulai; k <= r.selesai + 1; k++) {
      const bebas = k <= r.selesai && !disetujui.some(function (p) { return p.lab === r.lab && p.mulai <= k && k <= p.selesai; });
      if (bebas && !seg) seg = { lab: r.lab, mulai: k, selesai: k, kelas: r.kelas, mapel: r.mapel, nama: r.nama, sumber: r.sumber };
      else if (bebas) seg.selesai = k;
      else if (seg) { jadwal.push(seg); seg = null; }
    }
  });
  return jadwal.concat(disetujui);
}

function desc_(it) {
  const jam = it.mulai === it.selesai ? it.mulai : it.mulai + '–' + it.selesai;
  return 'jam ke-' + jam + ' ' + [it.kelas, it.mapel, it.nama].filter(String).join(', ');
}

function addDays_(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }

/** Nama dianggap sama bila inti namanya sama, tanpa sapaan (Bpk, Ibu, Pak, Bu) dan tanda baca. */
function samaNama_(a, b) {
  const n = function (x) { return String(x || '').toLowerCase().replace(/\b(bpk|bapak|pak|ibu|bu)\b\.?/g, '').replace(/[^a-z]/g, ''); };
  const x = n(a), y = n(b);
  return !!x && !!y && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0);
}
function samaKelas_(a, b) {
  const n = function (x) { return String(x || '').toUpperCase().replace(/\s+/g, ''); };
  return !!n(a) && n(a) === n(b);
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
    case 'adminPutusPesan':  return adminPutusPesan_(b);
    case 'adminSetKode':     return adminSetKode_(b);
    case 'adminInvList':     return invList_();
    case 'adminInvSimpan':   return adminInvSimpan_(b);
    case 'adminInvMassal':   return adminInvMassal_(b);
    case 'adminInvHapus':    return adminInvHapus_(b);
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
    perLab: s.perLab, perMapel: s.perMapel, kendalaBulanIni: s.kendalaBulanIni, kendalaStatus: s.kendalaStatus,
    pcSiap: pcSiap_()
  };
}

function buildSummary_(bulanStr) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(bulanStr || ''));
  if (!m) throw new Error('Format bulan harus yyyy-mm.');
  const y = +m[1], mo = +m[2] - 1;
  const now = new Date();
  const today = fmt_(now);
  const nowHM = Utilities.formatDate(now, TZ, 'HH.mm');
  const ctx = loadCtx_();
  const libur = ctx.libur;
  const jurnal = ctx.jurnal;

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
    planFor_(h.ds, ctx).forEach(function (p) {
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

  // Jurnal yang tidak cocok dengan jadwal berlaku maupun pesanan disetujui
  const tanpaIzin = [];
  const planCache = {};
  jb.forEach(function (j) {
    const plan = planCache[j.tanggal] = planCache[j.tanggal] || planFor_(j.tanggal, ctx);
    const cocok = plan.filter(function (p) { return overlap_(p, j); });
    const sesuai = cocok.some(function (p) { return samaNama_(p.nama, j.nama) || samaKelas_(p.kelas, j.kelas); });
    if (sesuai) return;
    tanpaIzin.push({ tanggal: j.tanggal, lab: j.lab, mulai: j.mulai, selesai: j.selesai, nama: j.nama, kelas: j.kelas,
      mapel: j.mapel, jenis: cocok.length ? 'Berbeda dari jadwal' : 'Tanpa jadwal atau izin',
      seharusnya: cocok.map(desc_).join('; ') });
  });
  tanpaIzin.sort(function (a, b2) { return b2.tanggal.localeCompare(a.tanggal) || a.mulai - b2.mulai; });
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
    tanpaIzin: tanpaIzin,
    pesananMenunggu: ctx.pesanan.filter(function (p) { return p.status === 'Menunggu' && p.tanggal >= today; }).length,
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
  return loadPesanan_().filter(function (p) { return p.tanggal >= from; })
    .sort(function (a, b2) { return a.tanggal.localeCompare(b2.tanggal) || a.mulai - b2.mulai; })
    .slice(0, 300);
}

/** Setujui atau tolak permintaan. Persetujuan dicek ulang terhadap pesanan lain yang sudah disetujui. */
function adminPutusPesan_(b) {
  req_(b.id, 'ID pemesanan');
  if (['Disetujui', 'Ditolak'].indexOf(b.keputusan) < 0) throw new Error('Keputusan tidak valid.');
  if (b.keputusan === 'Ditolak') req_(b.catatan, 'Alasan penolakan');
  const sh = sheet_(SH.PESAN);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (str_(data[i][0]) !== String(b.id)) continue;
    if (normStatus_(data[i][9]) !== 'Menunggu') throw new Error('Pesanan ini sudah ' + normStatus_(data[i][9]).toLowerCase() + '.');
    const s = slot_(data[i][3], data[i][4], data[i][5]);
    const tanggal = dateText_(data[i][2]);
    let ganti = str_(data[i][10]);
    if (b.keputusan === 'Disetujui') {
      const ctx = loadCtx_();
      const plan = planFor_(tanggal, ctx).filter(function (p) { return overlap_(p, s); });
      const lain = plan.filter(function (p) { return p.sumber === 'Pemesanan'; });
      if (lain.length) throw new Error('Bentrok dengan pesanan lain yang sudah disetujui: ' + desc_(lain[0]) + '.');
      ganti = plan.map(desc_).join('; '); // catat jadwal yang digantikan saat ini
    }
    sh.getRange(i + 1, 10, 1, 4).setValues([[b.keputusan, ganti, clean_(b.catatan), fmt_(new Date())]]);
    return { id: b.id, status: b.keputusan };
  }
  throw new Error('ID pemesanan tidak ditemukan.');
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


// ====== INVENTARIS ======
const KONDISI_UNIT = ['Baik', 'Rusak', 'Perbaikan'];

function invSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SH.INV);
  if (!sh) throw new Error('Sheet "Inventaris" belum ada. Jalankan setup().');
  return sh;
}

function invList_() {
  return rows_(SH.INV).map(function (r) {
    const unit = str_(r[4]);
    const baik = toInt_(r[6]) || 0, rusak = toInt_(r[7]) || 0, perbaikan = toInt_(r[8]) || 0;
    return {
      id: str_(r[0]), lab: normLab_(r[1]) || str_(r[1]), kategori: str_(r[2]), nama: str_(r[3]), unit: unit,
      jumlah: baik + rusak + perbaikan, baik: baik, rusak: rusak, perbaikan: perbaikan,
      status: unit ? (rusak ? 'Rusak' : perbaikan ? 'Perbaikan' : 'Baik') : '',
      spek: str_(r[9]), tahun: str_(r[10]), dana: str_(r[11]), kode: str_(r[12]),
      catatan: str_(r[13]), tglPerbaikan: dateText_(r[14]), diperbarui: r[15] instanceof Date ? fmt_(r[15]) : str_(r[15])
    };
  }).filter(function (x) { return x.id; });
}

/** Ringkasan publik: jumlah PC (per unit, kategori PC) yang baik per lab. */
function pcSiap_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SH.INV);
  if (!sh) return [];
  const list = invList_().filter(function (x) { return x.unit && /^pc$/i.test(x.kategori); });
  return LABS.map(function (lab) {
    const pc = list.filter(function (x) { return x.lab === lab; });
    return { lab: lab, total: pc.length, baik: pc.filter(function (x) { return x.status === 'Baik'; }).length };
  });
}

function invBaris_(id, b, kondisi) {
  return [id, b.lab, clean_(b.kategori), clean_(b.nama), clean_(b.unit),
    kondisi.baik + kondisi.rusak + kondisi.perbaikan, kondisi.baik, kondisi.rusak, kondisi.perbaikan,
    clean_(b.spek), clean_(b.tahun), clean_(b.dana), clean_(b.kode), clean_(b.catatan),
    b.tglPerbaikan ? fmt_(parseDate_(b.tglPerbaikan)) : '', new Date()];
}

function invValid_(b) {
  const lab = normLab_(b.lab);
  if (!lab) throw new Error('Pilih laboratorium.');
  req_(b.kategori, 'Kategori');
  req_(b.nama, 'Nama barang');
  if (b.tahun && !/^\d{4}$/.test(String(b.tahun).trim())) throw new Error('Tahun pengadaan ditulis 4 angka, mis. 2024.');
  let kondisi;
  if (str_(b.unit)) {
    if (KONDISI_UNIT.indexOf(b.status) < 0) throw new Error('Pilih kondisi unit.');
    kondisi = { baik: b.status === 'Baik' ? 1 : 0, rusak: b.status === 'Rusak' ? 1 : 0, perbaikan: b.status === 'Perbaikan' ? 1 : 0 };
  } else {
    kondisi = { baik: toInt_(b.baik) || 0, rusak: toInt_(b.rusak) || 0, perbaikan: toInt_(b.perbaikan) || 0 };
    if (kondisi.baik + kondisi.rusak + kondisi.perbaikan < 1) throw new Error('Isi jumlah barang (baik, rusak, atau perbaikan).');
  }
  return { lab: lab, kondisi: kondisi };
}

function adminInvSimpan_(b) {
  const v = invValid_(b);
  const data = Object.assign({}, b, { lab: v.lab, unit: str_(b.unit) });
  const sh = invSheet_();
  const rows = sh.getDataRange().getValues();
  // Nomor unit tidak boleh ganda di lab yang sama
  if (data.unit) {
    for (let i = 1; i < rows.length; i++) {
      if (str_(rows[i][0]) !== String(b.id || '') && normLab_(rows[i][1]) === v.lab &&
          str_(rows[i][4]).toLowerCase() === data.unit.toLowerCase())
        throw new Error('Nomor unit ' + data.unit + ' sudah ada di ' + v.lab + '.');
    }
  }
  if (b.id) {
    for (let i = 1; i < rows.length; i++) {
      if (str_(rows[i][0]) !== String(b.id)) continue;
      sh.getRange(i + 1, 1, 1, HEADERS.Inventaris.length).setValues([invBaris_(b.id, data, v.kondisi)]);
      return { id: b.id };
    }
    throw new Error('Barang tidak ditemukan.');
  }
  const id = newId_('I');
  sh.appendRow(invBaris_(id, data, v.kondisi));
  return { id: id };
}

/** Membuat banyak unit sekaligus, mis. PC 01 s.d. PC 70. Nomor yang sudah ada dilewati. */
function adminInvMassal_(b) {
  const lab = normLab_(b.lab);
  if (!lab) throw new Error('Pilih laboratorium.');
  req_(b.kategori, 'Kategori');
  req_(b.nama, 'Nama barang');
  const awalan = str_(b.awalan);
  req_(awalan, 'Awalan nomor');
  const dari = parseInt(b.dari, 10), sampai = parseInt(b.sampai, 10);
  if (!(dari >= 1 && sampai >= dari)) throw new Error('Rentang nomor tidak valid.');
  if (sampai - dari + 1 > 200) throw new Error('Paling banyak 200 unit sekali tambah.');
  if (b.tahun && !/^\d{4}$/.test(String(b.tahun).trim())) throw new Error('Tahun pengadaan ditulis 4 angka, mis. 2024.');

  const sh = invSheet_();
  const ada = {};
  sh.getDataRange().getValues().slice(1).forEach(function (r) {
    if (normLab_(r[1]) === lab) ada[str_(r[4]).toLowerCase()] = 1;
  });
  const lebar = Math.max(2, String(sampai).length);
  const stamp = Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss');
  const baru = [];
  let dilewati = 0;
  for (let n = dari; n <= sampai; n++) {
    const unit = awalan + ' ' + String(n).padStart(lebar, '0');
    if (ada[unit.toLowerCase()]) { dilewati++; continue; }
    const id = 'I' + stamp + (LABS.indexOf(lab) + 1) + String(n).padStart(3, '0') + Utilities.getUuid().slice(0, 2).toUpperCase();
    baru.push(invBaris_(id,
      { lab: lab, kategori: b.kategori, nama: b.nama, unit: unit, spek: b.spek, tahun: b.tahun, dana: b.dana, kode: '', catatan: '' },
      { baik: 1, rusak: 0, perbaikan: 0 }));
  }
  if (baru.length) sh.getRange(sh.getLastRow() + 1, 1, baru.length, baru[0].length).setValues(baru);
  return { dibuat: baru.length, dilewati: dilewati };
}

function adminInvHapus_(b) {
  req_(b.id, 'ID barang');
  const sh = invSheet_();
  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (str_(rows[i][0]) !== String(b.id)) continue;
    sh.deleteRow(i + 1);
    return { id: b.id };
  }
  throw new Error('Barang tidak ditemukan.');
}

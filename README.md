# Jurnal Penggunaan Laboratorium Komputer

MTs An-Nawawi 01 Berjan. Halaman statis untuk GitHub Pages, dengan Google Sheets sebagai database melalui Google Apps Script.

## Struktur

```
index.html              halaman utama untuk guru dan karyawan
admin.html              dasbor Ka Lab (masuk dengan kode admin)
assets/
  css/app.css           hasil build Tailwind (sudah jadi, ikut di-commit)
  js/
    config.js           URL web app Apps Script  ← ubah di sini bila URL berganti
    main.js             titik masuk, memuat pengaturan lalu menjalankan modul lain
    api.js              fetch GET/POST ke Apps Script
    state.js            data bersama antarmodul
    utils.js            tanggal WIB, escape HTML, localStorage, toast
    tabs.js             navigasi tab
    forms.js            validasi formulir dan pengiriman data
    availability.js     tab Ketersediaan (harian & pekanan)
    jurnal.js           tab Isi Jurnal
    pesan.js            tab Pesan Lab dan pembatalan
    riwayat.js          tab Riwayat Jurnal dan cetak
    admin/              modul dasbor: session, ringkasan, kendala, pesanan, pengaturan
  data/sop.json         isi SOP yang tampil di tab SOP (ubah di sini bila SOP direvisi)
  img/                  logo (WebP 1x/2x) dan favicon
  fonts/                Roboto variable (subset Latin) + lisensinya
src/input.css           sumber Tailwind (warna sekolah, komponen)
Code.gs                 backend, ditempel di Apps Script (tidak dipakai GitHub Pages)
package.json            skrip build Tailwind
```

## Mengubah tampilan

`assets/css/app.css` hanya berisi kelas yang benar-benar dipakai. Setelah menambah atau mengganti kelas Tailwind di HTML atau JS, build ulang:

```bash
npm install        # sekali saja
npm run build      # menghasilkan assets/css/app.css
npm run dev        # build otomatis setiap file disimpan
```

Kelas yang disusun di JavaScript harus ditulis utuh (`'bg-red-700'`, bukan `'bg-' + warna`) agar terdeteksi saat build.

## Sebelum setiap rilis

Jalankan `npm run rilis`. Perintah ini membangun CSS dan memberi nomor versi (`?v=...`) pada semua berkas JS, CSS, dan data, supaya browser tidak mencampur berkas lama dari cache dengan berkas baru. Tanpa langkah ini, pengguna bisa mendapat halaman setengah lama setengah baru selama sampai 10 menit setelah push.

## Mencoba di komputer sendiri

Modul JavaScript tidak jalan bila `index.html` dibuka langsung dari folder (`file://`). Jalankan server lokal:

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

## Unggah ke GitHub Pages

Commit semua file kecuali `node_modules/` (sudah ada di `.gitignore`). Bila perubahan belum tampil, tunggu beberapa menit lalu muat ulang dengan Ctrl+Shift+R.

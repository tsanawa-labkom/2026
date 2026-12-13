// Memberi nomor versi (?v=...) pada semua berkas JS, CSS, dan data yang dimuat halaman,
// agar browser tidak mencampur berkas lama dari cache dengan berkas baru setelah rilis.
// Jalankan lewat: npm run rilis
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const v = new Date().toISOString().replace(/\D/g, '').slice(0, 12); // yyyymmddhhmm (UTC)
const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : [p];
});

let n = 0;
const ubah = (path, fn) => {
  const before = readFileSync(path, 'utf8');
  const after = fn(before);
  if (after !== before) { writeFileSync(path, after); n++; }
};

// import antarmodul: from './x.js' → from './x.js?v=...'
for (const f of files('assets/js').filter((f) => f.endsWith('.js'))) {
  ubah(f, (s) => s
    .replace(/(from\s+'\.{1,2}\/[^'?]+\.js)(\?v=\w+)?'/g, `$1?v=${v}'`)
    .replace(/(fetch\('assets\/data\/[^'?]+\.json)(\?v=\w+)?'/g, `$1?v=${v}'`));
}
// halaman HTML: CSS dan skrip utama
for (const f of ['index.html', 'admin.html']) {
  ubah(f, (s) => s.replace(/(assets\/(?:css\/app\.css|js\/(?:admin\/)?main\.js))(\?v=\w+)?"/g, `$1?v=${v}"`));
}
console.log(`Versi ${v} dipasang pada ${n} berkas.`);

// Menjalankan aplikasi asli dan menguji: buka PDF, --list (menu klik kanan), gabung, simpan tanpa menimpa.
import { _electron } from 'playwright-core';
import electron from 'electron';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinapdf-test ')), at = n => path.join(dir, n);
const pdf = async n => { const d = await PDFDocument.create(); for (let i = 0; i < n; i++) d.addPage([300, 400]).drawText('Halaman ' + (i + 1)); return d.save(); };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
fs.writeFileSync(at('dok.pdf'), await pdf(3));
for (const n of ['foto10.png', 'foto2.png', 'foto1.png', 'foto é 3.png']) fs.writeFileSync(at(n), png);
fs.writeFileSync(at('catatan.txt'), 'Halo'); fs.writeFileSync(at('Gabungan.pdf'), 'jangan ditimpa');
const list = (name, files) => { fs.writeFileSync(at(name), files.map(at).join('\r\n')); return at(name); };
const flags = process.platform === 'linux' ? ['--no-sandbox'] : [];

const app = await _electron.launch({ executablePath: electron, args: ['.', ...flags, at('dok.pdf')] });
try {
  const page = await app.firstWindow(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.waitForFunction(() => document.querySelectorAll('.page canvas').length > 0);
  assert.equal(await page.innerText('#pn'), '/ 3'); assert.equal(await page.title(), 'dok.pdf - PinaPDF');

  // Tanpa GPU: mencegah jendela hitam pada driver grafis yang bermasalah.
  assert.match(await app.evaluate(({ app }) => app.getGPUFeatureStatus().gpu_compositing), /^disabled/);

  // Instance kedua menyerahkan daftar ke jendela yang sudah terbuka, lalu keluar sendiri.
  const l = list('pinapdf-1.list', ['foto10.png', 'dok.pdf', 'foto2.png', 'catatan.txt', 'foto1.png', 'foto é 3.png']);
  spawnSync(electron, ['.', ...flags, '--list', l], { timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll('.row').length === 6);
  assert.deepEqual(await page.locator('.row b').allInnerTexts(), ['catatan.txt', 'dok.pdf', 'foto é 3.png', 'foto1.png', 'foto2.png', 'foto10.png']);
  assert.equal(fs.existsSync(l), false); assert.equal(await page.title(), 'Gabung 6 file - PinaPDF');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });

  let asked;
  await app.evaluate(({ dialog }) => { dialog.showSaveDialog = async (_w, o) => { globalThis.asked = o.defaultPath; return { canceled: false, filePath: o.defaultPath }; }; });
  await page.click('#go'); await page.waitForSelector('#done:not([hidden])'); await page.click('#dSave');
  await page.waitForFunction(() => document.querySelector('#toast').innerText.includes('tersimpan'));
  asked = await app.evaluate(() => globalThis.asked);
  assert.equal(path.basename(asked), 'Gabungan (2).pdf'); assert.equal(path.dirname(asked), dir);
  assert.equal(fs.readFileSync(at('Gabungan.pdf'), 'utf8'), 'jangan ditimpa');
  assert.equal((await PDFDocument.load(fs.readFileSync(asked))).getPageCount(), 8);

  // Jendela tidak boleh membaca file yang tidak dipilih pengguna.
  assert.equal(await page.evaluate(f => window.pinapdf.read(f).then(() => 'terbaca', () => 'ditolak'), at('Gabungan.pdf')), 'ditolak');

  if (process.env.LOCKED) { // PDF dengan kata sandi "rahasia"
    spawnSync(electron, ['.', ...flags, process.env.LOCKED], { timeout: 30000 });
    await page.waitForSelector('#pw[open]'); await page.fill('#pwI', 'salah'); await page.click('#pw .main');
    await page.waitForFunction(() => document.querySelector('#pwT').textContent.includes('salah') && document.querySelector('#pw').open);
    await page.fill('#pwI', 'rahasia'); await page.click('#pw .main');
    await page.waitForFunction(() => document.title.startsWith('kunci.pdf') && document.querySelectorAll('.page canvas').length);
    if (process.env.SHOT2) await page.screenshot({ path: process.env.SHOT2 });
  }
  assert.deepEqual(errors, []);
  console.log('Semua uji lulus');
} finally { await app.close(); fs.rmSync(dir, { recursive: true, force: true }); }

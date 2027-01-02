// Menjalankan aplikasi asli dan menguji: buka PDF, --list (menu klik kanan), gabung, simpan tanpa menimpa.
import { _electron } from 'playwright-core';
import electronNow from 'electron'; const electron = process.env.ELECTRON || electronNow; // ELECTRON: uji versi Windows 7
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { PDFDocument, rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix, drawObject } from 'pdf-lib';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinapdf-test ')), at = n => path.join(dir, n);
const pdf = async n => { const d = await PDFDocument.create(); for (let i = 0; i < n; i++) d.addPage([300, 400]).drawText('Halaman ' + (i + 1), { x: 60, y: 30 }); return d.save(); };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
fs.writeFileSync(at('dok.pdf'), await pdf(3));
for (const n of ['foto10.png', 'foto2.png', 'foto1.png', 'foto é 3.png']) fs.writeFileSync(at(n), png);
fs.writeFileSync(at('catatan.txt'), 'Halo'); fs.writeFileSync(at('Gabungan.pdf'), 'jangan ditimpa');
for (const d of ['profil', 'profil-gambar', 'profil-en']) { fs.mkdirSync(at(d)); fs.writeFileSync(at(d + '/pengaturan.json'), JSON.stringify(d === 'profil-en' ? { seen: '99.0.0' } : { lang: 'id', donated: true, seen: '99.0.0' })); }
const list = (name, files) => { fs.writeFileSync(at(name), files.map(at).join('\r\n')); return at(name); };
process.env.PINAPDF_DONATION = ''; // uji tidak memanggil server sungguhan
const quit = async a => { const p = a.process(), gone = new Promise(r => p.exitCode !== null ? r() : p.once('exit', r)); await a.evaluate(({ app }) => app.exit(0)).catch(() => {}); await Promise.race([gone, new Promise(r => setTimeout(r, 8000))]); }; // tunggu kunci profil dilepas
const flags = process.platform === 'linux' ? ['--no-sandbox'] : [];

const data = '--user-data-dir=' + at('profil'); flags.push(data);
// Popup "Yang baru": muncul sekali setelah update, tidak muncul pada pemasangan pertama.
for (const [nama, isi, harap] of [['baru', null, 0], ['lama', { lang: 'id', donated: true, printerAsked: true }, 1], ['lompat', { donated: true, printerAsked: true, seen: '1.3.1' }, 3]]) {
  fs.mkdirSync(at('profil-' + nama)); const file = at(`profil-${nama}/pengaturan.json`), now = JSON.parse(fs.readFileSync('package.json', 'utf8')).version; if (isi) fs.writeFileSync(file, JSON.stringify(isi));
  for (const kali of [1, 2]) {
    const a = await _electron.launch({ executablePath: electron, args: ['.', ...flags, '--user-data-dir=' + at('profil-' + nama)] }), p = await a.firstWindow(); await p.waitForSelector('#bHelp');
    if (harap && kali === 1) { await p.waitForSelector('dialog.newsd'); const t = await p.innerText('dialog.newsd'); assert.match(t, nama === 'lama' ? /Yang baru di PinaPDF 1\./ : /What’s new in PinaPDF[\s\S]*Version 1\.4\.1[\s\S]*Version 1\.4\.0/); assert.equal(await p.locator('dialog.newsd ul').count(), harap); await p.waitForTimeout(300); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `yang-baru-${nama}.png`) }); await p.click('dialog.newsd .main'); await p.waitForFunction(() => !document.querySelector('dialog')); }
    else { await p.waitForTimeout(1800); assert.equal(await p.locator('dialog.newsd').count(), 0, nama + kali); }
    await quit(a); assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).seen, now);
  }
}
// Gabung gambar saja, lalu buka di pembaca: area baca harus tampil penuh dan gambarnya terlihat.
{
  const a = await _electron.launch({ executablePath: electron, args: ['.', ...flags, '--user-data-dir=' + at('profil-gambar'), '--combine', at('foto1.png'), at('foto2.png')] }), p = await a.firstWindow();
  await p.waitForFunction(() => document.querySelectorAll('.row').length === 2); await p.click('#go'); await p.waitForSelector('#done:not([hidden])'); await p.click('#dOpen');
  await p.waitForFunction(() => document.querySelector('.page .textLayer')); await p.waitForTimeout(1000);
  const r = await p.evaluate(() => { const b = document.querySelector('#pages').getBoundingClientRect(), f = document.querySelector('.foot').getBoundingClientRect(); return { tinggi: b.height / innerHeight, bawah: Math.round(f.bottom) - innerHeight, atas: document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('#pages')?.id }; });
  await quit(a);
  assert.ok(r.tinggi > .4, `area baca terjepit: ${r.tinggi}`); assert.equal(r.bawah, 0); assert.equal(r.atas, 'pages');
}
// Pemasangan baru: bahasa Inggris, pop up donasi muncul tiap dibuka sampai pengguna menyatakan sudah donasi, lalu bahasa diganti.
for (const step of ['pertama', 'kedua', 'sesudah donasi']) {
  const a = await _electron.launch({ executablePath: electron, args: ['.', ...flags, '--user-data-dir=' + at('profil-en')] }), p = await a.firstWindow(), bad = []; p.on('console', m => { if (m.type() === 'error') bad.push(m.text()); });
  if (step !== 'sesudah donasi') { await p.waitForSelector('dialog.sup'); assert.match(await p.innerText('dialog.sup'), /This app is free[\s\S]*Open Saweria/); await p.click(step === 'pertama' ? 'dialog .acts button:has-text("Maybe later")' : 'dialog .acts button:has-text("I have donated")'); await p.waitForTimeout(300); }
  else { await p.waitForSelector('.start'); await p.waitForTimeout(2000); assert.equal(await p.locator('dialog').count(), 0); assert.match(await p.innerText('body'), /What would you like to do/); assert.equal(await p.isEnabled('#bOcr'), false); await p.click('[data-rb=file]'); assert.ok(await p.isVisible('#bOpt') && await p.isEnabled('#bOpt')); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'alat.png') }); { await p.click('#bOpt'); assert.equal(await p.isVisible('#vComp'), true); await p.click('#mJoin'); await p.click('#mComp'); assert.match(await p.title(), /^Compress PDF/); await p.click('[data-rb=home]'); const over = await p.evaluate(() => { const t = document.querySelector('.top'); return t.scrollWidth - t.clientWidth; }); assert.ok(over <= 0, 'kepala jendela terlalu lebar: ' + over); } await p.click('#bLang'); await p.click('#menu button:has-text("Bahasa Indonesia")'); const q = await a.waitForEvent('window'); await q.waitForSelector('.start'); assert.match(await q.innerText('.start'), /Mau mengerjakan apa/); }
  assert.deepEqual(bad, []); await quit(a);
}
// Dengan server donasi: kode tampil, tombol tidak bisa dipakai sebelum donasi benar-benar masuk, lalu pop up hilang sendiri.
{
  const { server, donate, adminData } = await import('./donation-server.mjs'); const { url, close } = await server(); fs.mkdirSync(at('profil-donasi')); const env = { ...process.env, PINAPDF_DONATION: url }, open = () => _electron.launch({ executablePath: electron, env, args: ['.', ...flags, '--user-data-dir=' + at('profil-donasi')] });
  let a = await open(), p = await a.firstWindow(); await p.waitForSelector('dialog.sup .code'); await a.evaluate(({ ipcMain }) => { ipcMain.removeAllListeners('saweria'); }); const code = await p.innerText('.sup .code b'); assert.equal(await p.locator('.steps li').count(), 4); assert.match(code, /^PINA-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  await p.click('dialog .acts button:has-text("I have donated")'); await p.waitForFunction(() => document.querySelector('.state').textContent.includes('No donation')); await p.click('dialog .main'); await p.waitForFunction(() => document.querySelector('.state').textContent.includes('Waiting')); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'donasi.png') });
  await p.click('.sayline button'); await p.waitForSelector('#sayMsg'); await p.selectOption('.say select', 'masalah'); await p.fill('#sayMsg', 'Tolong tambah nomor halaman'); await p.fill('.say input', 'budi@example.com'); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'saran.png') }); await p.click('.sayfoot .main'); await p.waitForFunction(() => document.querySelector('.sayfoot .state').textContent.startsWith('Sent')); { const d = await adminData(url); assert.deepEqual([d.saran.length, d.saran[0].jenis, d.saran[0].pesan, d.saran[0].kontak], [1, 'masalah', 'Tolong tambah nomor halaman', 'budi@example.com']); assert.match(d.saran[0].versi, /^\d+\.\d+\.\d+ \(en\)$/); }
  await p.click('.htabs [data-t=about]'); assert.match(await p.innerText('.about'), /Made by\s+ASKER[\s\S]*asker\.hdt-bersama\.web\.id/); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'tentang.png') }); await p.keyboard.press('Escape'); await p.click('#bSup'); await p.waitForSelector('dialog.sup .code');
  assert.equal(await donate(url, 'Semangat! ' + code.toLowerCase().replaceAll('-', ' '), 'kunci-salah'), 403); assert.equal(await p.locator('dialog.sup').count(), 1); assert.equal(await donate(url, 'Semangat! ' + code.toLowerCase().replaceAll('-', ' ')), 200);
  await p.waitForFunction(() => !document.querySelector('dialog'), null, { timeout: 15000 }); await quit(a); a = await open(); p = await a.firstWindow(); await p.waitForSelector('.start'); await p.waitForTimeout(2500); assert.equal(await p.locator('dialog').count(), 0); await quit(a); close();
}
const app = await _electron.launch({ executablePath: electron, args: ['.', ...flags, at('dok.pdf')] });
try {
  const page = await app.firstWindow(), errors = [];
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(...(process.env.SIZE || '1008x681').split('x').map(Number)));
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.waitForFunction(() => document.querySelectorAll('.page canvas').length > 0);
  assert.equal(await page.innerText('#pn'), '/ 3'); assert.equal(await page.title(), 'dok.pdf - PinaPDF');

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

  // ---------- Fitur pengelolaan halaman dan coretan ----------
  const use = async sel => { const g = await page.evaluate(q => document.querySelector(q).closest('.grp')?.dataset.g, sel); if (g) await page.click(`[data-rb=${g}]`); await page.click(sel); }; // alat dikelompokkan di bilah atas
  const pages = async f => (await PDFDocument.load(fs.readFileSync(at(f)))).getPageCount();
  const saved = n => page.waitForFunction(t => document.querySelector('#toast').innerText.includes(t), n);
  const drag = async (sel, a, b) => { const r = await page.locator(sel).boundingBox(); await page.mouse.move(r.x + a[0], r.y + a[1]); await page.mouse.down(); await page.mouse.move(r.x + (a[0] + b[0]) / 2, r.y + (a[1] + b[1]) / 2, { steps: 4 }); await page.mouse.move(r.x + b[0], r.y + b[1], { steps: 4 }); await page.mouse.up(); };
  const ink = () => page.evaluate(() => { let n = 0; for (const c of document.querySelectorAll('.page:first-child .ov')) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; } return n; });
  const text = async f => { const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs'); const p = await getDocument({ data: new Uint8Array(fs.readFileSync(at(f))), verbosity: 0 }).promise, o = []; for (let i = 1; i <= p.numPages; i++) o.push((await (await p.getPage(i)).getTextContent()).items.map(x => x.str).join('').trim()); return o; };
  const shot = async n => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }); };
  await page.click('[data-rb=home]'); await page.waitForFunction(() => document.querySelectorAll('.page .ov').length > 0); await page.waitForTimeout(300);

  await page.locator('.th').nth(0).click(); await page.keyboard.press('Control+d'); // gandakan
  assert.equal(await page.innerText('#pn'), '/ 4'); await page.keyboard.press('Control+z'); assert.equal(await page.innerText('#pn'), '/ 3');
  await page.fill('#selIn', '9'); await page.press('#selIn', 'Enter'); await saved('Isi antara');
  await page.fill('#selIn', '1, 3'); await page.press('#selIn', 'Enter'); assert.equal(await page.innerText('#selN'), '2 dipilih');
  await page.addStyleTag({ content: '.th div{zoom:.4}' }); // kedua thumbnail harus terlihat di layar kecil server uji
  await page.locator('.th').nth(1).click(); await page.locator('.th').nth(1).dragTo(page.locator('.th').nth(0), { targetPosition: { x: 40, y: 4 } }); // halaman 2 ke depan
  await page.keyboard.press('Control+s'); await saved('dok.pdf tersimpan'); assert.deepEqual(await text('dok.pdf'), ['Halaman 2', 'Halaman 1', 'Halaman 3']);
  await page.locator('.th').nth(0).click(); await page.click('#selRotR'); await page.click('#selDel'); assert.equal(await page.innerText('#pn'), '/ 2');
  await page.click('#bUndo'); await page.click('#bUndo'); assert.equal((await page.title()).startsWith('*'), false); // kembali ke keadaan tersimpan

  await use('[data-tool=pen]'); await page.waitForTimeout(200); await drag('.page >> nth=0', [60, 60], [200, 120]); const one = await ink(); assert.ok(one > 50);
  await use('[data-tool=mark]'); await drag('.page >> nth=0', [60, 200], [300, 200]); assert.ok(await ink() > one + 500);
  await use('[data-tool=erase]'); await drag('.page >> nth=0', [180, 180], [180, 220]); assert.equal(await ink(), one);
  await use('[data-tool=sign]'); await page.click('#strip .main'); await drag('.pad', [60, 60], [300, 120]); await shot('tanda-tangan'); await page.click('dialog .main'); await page.waitForSelector('#strip img');
  await page.locator('.page').nth(0).click({ position: { x: 260, y: 300 } }); await page.waitForTimeout(200); assert.ok(await ink() > one); await shot('coretan');
  await page.keyboard.press('Escape'); const before = fs.readFileSync(at('dok.pdf')).length; await page.keyboard.press('Control+s'); await page.waitForFunction(() => !document.title.startsWith('*')); assert.ok(fs.readFileSync(at('dok.pdf')).length > before);

  await use('#bMark'); await page.waitForSelector('.page .ribbon', { state: 'attached' });
  await use('#bSplit'); await page.locator('.cut').nth(0).click(); await shot('pisah'); await page.click('#splitOk'); // pisah
  await app.evaluate(({ dialog }, d) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [d] }); }, dir); await page.click('dialog .main'); await saved('2 file tersimpan');
  assert.equal(await pages('dok - bagian 1.pdf'), 1); assert.equal(await pages('dok - bagian 2.pdf'), 2);

  await page.fill('#selIn', '1'); await page.press('#selIn', 'Enter'); await use('#bFlat'); await page.selectOption('dialog select', '150'); await page.click('dialog .main'); await saved('(rata).pdf tersimpan'); // ratakan
  assert.deepEqual(await text('dok (rata).pdf'), ['', 'Halaman 1', 'Halaman 3']);

  // OCR pada halaman yang sudah menjadi gambar, lalu cari teksnya
  spawnSync(electron, ['.', ...flags, at('dok (rata).pdf')], { timeout: 30000 }); await page.waitForFunction(() => document.title.startsWith('dok (rata)'));
  await use('#bOcr'); await page.click('dialog .main'); await page.waitForFunction(() => document.querySelector('dialog')?.innerText.includes('OCR selesai'), null, { timeout: 90000 });
  assert.match(await page.innerText('dialog'), /1 halaman dikenali.*2 halaman dilewati/s); await page.click('dialog .main');
  await page.keyboard.press('Control+f'); await page.fill('#q', 'halaman 2'); await page.waitForFunction(() => document.querySelector('#fn').textContent === '1 dari 1'); await shot('ocr'); await page.click('#fX');
  await page.keyboard.press('Control+s'); await page.waitForFunction(() => !document.title.startsWith('*')); assert.match((await text('dok (rata).pdf'))[0], /Halaman 2/);

  // Catatan dari teks dan snapshot, ekspor ke Word
  await use('#bNotes'); await page.waitForTimeout(500);
  await page.evaluate(() => { const s = document.querySelector('.textLayer span'); getSelection().selectAllChildren(s); }); await page.click('#nTake'); await page.fill('dialog input', 'Topik uji'); await page.click('dialog .main'); await page.waitForSelector('#nlist .nb'); await page.waitForSelector('.nh', { state: 'attached' });
  await page.locator('.th').nth(0).click(); await use('[data-tool=snap]'); await page.waitForTimeout(600);
  for (let k = 0; k < 3 && !await page.locator('#menu button').count(); k++) { if (k) console.log('menu snapshot belum muncul:', await page.evaluate(() => { const r = document.querySelector('.page').getBoundingClientRect(), e = document.elementFromPoint(r.x + 20, r.y + 200); return JSON.stringify([r.x, r.y, r.width, e?.id, e?.className, e?.tagName]); })); await drag('.page >> nth=0', [20, 200], [220, 320]); await page.waitForTimeout(800); }
  await page.click('#menu button:has-text("Tambah ke catatan")'); await page.waitForSelector('#nlist img'); await shot('catatan');
  await page.click('#nExp'); await page.click('dialog .main'); await saved('Topik uji.docx tersimpan'); assert.equal(fs.readFileSync(at('Topik uji.docx')).subarray(0, 2).toString(), 'PK');

  // ---------- Edit ----------
  const ex = await PDFDocument.create(), fb = await ex.embedFont('Times-Bold'), ep = ex.addPage([500, 600]); ep.drawRectangle({ x: 0, y: 480, width: 500, height: 60, color: rgb(.1, .3, .7) });
  ep.drawText('Harga Lama 1.000', { x: 50, y: 500, size: 24, font: fb, color: rgb(1, 1, 0) }); ep.drawText('Baris biasa', { x: 50, y: 400, size: 14 }); fs.writeFileSync(at('edit.pdf'), await ex.save());
  spawnSync(electron, ['.', ...flags, at('edit.pdf')], { timeout: 30000 }); await page.waitForFunction(() => document.title.startsWith('edit.pdf') && document.querySelector('.textLayer span')); await page.waitForTimeout(400);
  await use('[data-tool=edit]'); await page.waitForTimeout(300); const sc = (await page.locator('.page').first().boundingBox()).width / 500, pt = (x, y) => ({ position: { x: x * sc, y: (600 - y) * sc } }), pg1 = page.locator('.page').first();
  await pg1.hover(pt(90, 506)); await page.waitForSelector('.hov'); await pg1.click(pt(90, 506)); await page.waitForSelector('.ted'); await shot('edit-teks');
  assert.equal(await page.inputValue('.ted'), 'Harga Lama 1.000'); assert.match(await page.evaluate(() => document.querySelector('.ted').style.cssText), /bold.*Times.*color: rgb\(255, 255, 0\).*background: rgb\(2[56], 7[67], 17[89]\)/s);
  await page.fill('.ted', 'Harga Baru 2.500'); await page.keyboard.press('Escape'); await page.waitForFunction(() => document.title.startsWith('* ')); await page.waitForSelector('.sel1');
  await pg1.click(pt(80, 404)); await page.waitForSelector('.ted'); await page.keyboard.press('Escape'); // tanpa perubahan: tidak ada langkah urungkan baru
  await page.click('#bUndo'); assert.equal((await page.title()).startsWith('*'), false); await page.click('#bRedo');
  await page.click('#strip button:has-text("Tambah teks")'); await pg1.click(pt(60, 330)); await page.keyboard.type('Teks baru'); await page.keyboard.press('Enter'); await page.keyboard.type('baris dua'); await page.click('#strip .bi.b'); await page.keyboard.press('Control+s'); await page.waitForFunction(() => !document.title.startsWith('*'));
  const words = await text('edit.pdf'); assert.doesNotMatch(words[0], /Lama|1\.000/); assert.match(words[0], /Baris biasa/); assert.match(words[0], /Harga Baru 2\.500.*Teks baru.*baris dua/s);
  await page.screenshot({ path: at('besar.png') }); await page.setInputFiles('#fImg', at('besar.png')); await page.waitForSelector('.sel1 .hd'); await page.waitForTimeout(300); const b0 = await page.locator('.sel1').boundingBox(); const h0 = await page.locator('.hd').boundingBox(); await page.mouse.move(h0.x + 7, h0.y + 7); await page.mouse.down(); await page.mouse.move(h0.x - 60, h0.y - 60, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(200); assert.ok((await page.locator('.sel1').boundingBox()).width < b0.width - 30);
  await page.click('#strip button:has-text("Kotak")'); await drag('.page >> nth=0', [300 * sc, 250 * sc], [420 * sc, 300 * sc]); await page.click('#strip button:has-text("Garis")'); await drag('.page >> nth=0', [300 * sc, 320 * sc], [450 * sc, 320 * sc]); await page.click('#strip button:has-text("Penutup")'); await drag('.page >> nth=0', [40 * sc, 180 * sc], [160 * sc, 210 * sc]); await page.waitForTimeout(200); await shot('edit-bentuk');
  const n0 = await ink(); await page.keyboard.press('Delete'); await page.waitForTimeout(200); assert.ok(await ink() < n0); await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+s'); await page.waitForFunction(() => !document.title.startsWith('*')); if (process.env.SHOTS) fs.copyFileSync(at('edit.pdf'), path.join(process.env.SHOTS, 'edit.pdf')); await page.keyboard.press('Control+w'); await page.waitForFunction(() => document.title.startsWith('dok (rata)'));

  // ---------- Perkecil file ----------
  const big = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; const g = c.getContext('2d'); for (let i = 0; i < 6000; i++) { g.fillStyle = `hsl(${i * 7 % 360} 70% ${30 + i % 50}%)`; g.fillRect(i * 97 % 2400, i * 53 % 1800, 90, 70); } return [c.toDataURL('image/jpeg', .97), (c.width = 900, c.height = 700, g.fillStyle = 'rgba(0,120,255,.5)', g.arc(450, 350, 300, 0, 7), g.fill(), c.toDataURL('image/png'))]; });
  const bd = await PDFDocument.create(), bp = bd.addPage([595, 842]); bp.drawImage(await bd.embedJpg(big[0]), { x: 50, y: 400, width: 400, height: 300 }); bp.drawImage(await bd.embedPng(big[1]), { x: 100, y: 100, width: 200, height: 155 }); bp.drawText('Teks tetap ada', { x: 50, y: 360 }); fs.writeFileSync(at('besar.pdf'), await bd.save()); if (process.env.SHOTS) fs.copyFileSync(at('besar.pdf'), path.join(process.env.SHOTS, 'besar.pdf'));
  spawnSync(electron, ['.', ...flags, at('besar.pdf')], { timeout: 30000 }); await page.waitForFunction(() => document.title.startsWith('besar.pdf')); await use('#bOpt'); await page.waitForSelector('#cList .row'); await page.check('input[value=low]'); await page.click('#cGo'); await page.waitForSelector('#cList small.good'); await shot('perkecil'); await page.click('#cSave'); await saved('besar (kecil).pdf tersimpan');
  // Target ukuran: tercapai, mustahil, dan sudah di bawah target. Lalu beberapa file ke satu folder.
  const row = n => page.locator('#cList .row').nth(n).innerText(); await page.click('#cAgain'); await page.check('input[value=fit]'); await page.fill('#cMax', '0,15'); await page.setInputFiles('#fComp', [at('dok.pdf'), at('foto1.png')]); await page.waitForFunction(() => document.querySelectorAll('#cList .row').length === 3); assert.match(await row(2), /Hanya PDF/);
  fs.copyFileSync(at('besar.pdf'), at('besar 2.pdf')); await page.setInputFiles('#fComp', at('besar 2.pdf')); await page.waitForFunction(() => document.querySelectorAll('#cList .row').length === 4); await page.click('#cGo'); await page.waitForSelector('#cSave:not([hidden])', { timeout: 60000 }); assert.match(await row(1), /sudah di bawah target/); await shot('kompres'); await page.click('#cSave'); await saved('2 file tersimpan, total');
  for (const f of ['besar 2 (kecil).pdf', 'besar (kecil) (2).pdf']) { const z = fs.statSync(at(f)).size; console.log('target 150 KB:', f, z); assert.ok(z <= 150000 && z > 50000, f); }
  await page.click('#cAgain'); await page.fill('#cMax', '0,05'); await page.evaluate(() => { for (const b of [...document.querySelectorAll('#cList .row button')].slice(1).reverse()) b.click(); }); await page.click('#cGo'); await page.waitForSelector('#cSave:not([hidden])', { timeout: 60000 }); console.log('target 50 KB:', (await row(0)).replace(/\n/g, ' ')); await page.click('#cClear'); await page.click('[data-rb=file]');
  const s0 = fs.statSync(at('besar.pdf')).size, s1 = fs.statSync(at('besar (kecil).pdf')).size; console.log('perkecil', s0, '->', s1); assert.ok(s1 < s0 / 4); assert.match((await text('besar (kecil).pdf'))[0], /Teks tetap ada/); if (process.env.SHOTS) fs.copyFileSync(at('besar (kecil).pdf'), path.join(process.env.SHOTS, 'kecil.pdf')); await page.keyboard.press('Control+w');

  // ---------- Kompres PDF yang sedang terbuka tanpa memilihnya lagi ----------
  fs.copyFileSync(at('besar.pdf'), at('buka.pdf')); spawnSync(electron, ['.', ...flags, at('buka.pdf')], { timeout: 30000 }); await page.waitForFunction(() => document.title.startsWith('buka.pdf')); await page.click('#mComp'); await page.waitForSelector('#cList .row'); assert.equal(await page.locator('#cList .row').count(), 1); assert.match(await row(0), /buka\.pdf/);
  await page.check('input[value=low]'); await page.click('#cGo'); await page.waitForSelector('#cOver:not([hidden])'); await page.click('#cOver'); await shot('ganti'); await page.click('dialog .main'); await saved('buka.pdf diganti'); assert.ok(fs.statSync(at('buka.pdf')).size < 80000); await page.click('[data-rb=home]'); assert.equal((await page.title()).startsWith('buka.pdf'), true); await page.click('#mJoin'); await page.click('#jOpen'); await page.waitForFunction(() => [...document.querySelectorAll('#list .row b')].some(b => b.textContent === 'buka.pdf')); await page.click('[data-rb=home]'); await page.keyboard.press('Control+w');

  // ---------- Ukuran halaman campur: halaman sempit tetap terlihat di samping halaman yang jauh lebih lebar ----------
  { const d = await PDFDocument.create(); d.addPage([595, 842]).drawText('Sempit', { x: 60, y: 700 }); for (let i = 0; i < 4; i++) d.addPage([1500, 600]); d.addPage([595, 842]); fs.writeFileSync(at('campur.pdf'), await d.save()); }
  spawnSync(electron, ['.', ...flags, at('campur.pdf')], { timeout: 30000 }); await page.waitForFunction(() => document.title.startsWith('campur.pdf')); await page.waitForSelector('.page:first-child .textLayer span'); await shot('campur');
  assert.ok(await page.evaluate(() => { const b = document.querySelector('#pages').getBoundingClientRect(), e = document.querySelector('.page').getBoundingClientRect(); return e.left >= b.left - 1 && e.right <= b.right + 1; }), 'halaman sempit harus terlihat penuh'); await page.keyboard.press('Control+w');

  // ---------- Geser teks dan gambar yang sudah ada ----------
  const gd = await PDFDocument.create(), gp = gd.addPage([500, 600]), gj = await gd.embedJpg(big[0]), gk = gp.node.newXObject('Im', gj.ref); gp.drawText('Pindahkan saya', { x: 50, y: 500, size: 18 }); gp.drawText('Tetap di sini', { x: 50, y: 470, size: 12 }); gp.drawImage(gj, { x: 300, y: 400, width: 120, height: 90 }); gp.drawImage(await gd.embedPng(big[1]), { x: 300, y: 100, width: 90, height: 70 });
  gp.pushOperators(pushGraphicsState(), concatTransformationMatrix(100, 0, 0, -75, 50, 275), drawObject(gk), popGraphicsState()); fs.writeFileSync(at('geser.pdf'), await gd.save()); const size0 = fs.statSync(at('geser.pdf')).size; // gambar ketiga tercermin
  spawnSync(electron, ['.', ...flags, at('geser.pdf')], { timeout: 30000 }); await page.waitForFunction(() => document.title.startsWith('geser.pdf') && document.querySelector('.textLayer span')); await page.evaluate(() => { document.querySelector('#notes').hidden = true; }); await page.waitForTimeout(500); await use('[data-tool=edit]'); await page.waitForTimeout(300);
  const g1 = (await page.locator('.page').first().boundingBox()).width / 500, mv = async (a, b) => { await page.evaluate(y => { document.querySelector('#pages').scrollTop = y; }, Math.max(0, (600 - Math.max(a[1], b[1])) * g1 - 60)); await page.waitForTimeout(150); await drag('.page >> nth=0', [a[0] * g1, (600 - a[1]) * g1], [b[0] * g1, (600 - b[1]) * g1]); await page.waitForTimeout(700); };
  await mv([90, 506], [140, 556]); await page.waitForFunction(() => document.title.startsWith('* ')); await mv([360, 445], [310, 345]); await page.waitForSelector('.sel1'); if (process.env.SHOTS) await shot('geser'); await mv([100, 240], [160, 180]);
  await page.evaluate(y => { document.querySelector('#pages').scrollTop = y; }, 420 * g1); await page.waitForTimeout(200); await page.locator('.page').first().click({ position: { x: 345 * g1, y: 465 * g1 } }); await page.waitForSelector('.sel1'); await page.keyboard.press('Delete'); await page.waitForTimeout(700);
  await page.click('#bUndo'); await page.waitForTimeout(400); await page.click('#bRedo'); await page.waitForTimeout(400);
  // Putar: lewat angka, tombol 90 derajat, lalu pegangan
  const at2 = async (x, y) => { await page.evaluate(v => { document.querySelector('#pages').scrollTop = v; }, Math.max(0, (600 - y) * g1 - 140)); await page.waitForTimeout(200); await page.locator('.page').first().click({ position: { x: x * g1, y: (600 - y) * g1 } }); await page.waitForSelector('#strip .deg'); };
  await at2(300, 345); await page.fill('#strip .deg', '30'); await page.press('#strip .deg', 'Enter'); await page.waitForTimeout(500); await shot('putar'); await page.click('#strip .turn + button'); await page.waitForTimeout(400); assert.equal(await page.inputValue('#strip .deg'), '120');
  { const c = await page.locator('.sel1').boundingBox(), h = await page.locator('.rh').boundingBox(), cx = c.x + c.width / 2, cy = c.y + c.height / 2; await page.mouse.move(h.x + 8, h.y + 8); await page.mouse.down(); await page.mouse.move(cx + 80, cy - 10, { steps: 5 }); await page.mouse.move(cx + 60, cy - 60, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(500); const g = +(await page.inputValue('#strip .deg')); assert.ok(Math.abs(g - 45) < 4, 'sudut pegangan ' + g); }
  await page.keyboard.press('Control+s'); await page.waitForFunction(() => !document.title.startsWith('*'));
  { const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs'), q = await (await getDocument({ data: new Uint8Array(fs.readFileSync(at('geser.pdf'))), verbosity: 0 }).promise).getPage(1), t = (await q.getTextContent()).items.filter(x => x.str.trim()).map(x => [x.str, Math.round(x.transform[4]), Math.round(x.transform[5])]), o = await q.getOperatorList();
    const m = t.find(x => x[0] === 'Pindahkan saya'); assert.ok(Math.abs(m[1] - 100) < 4 && Math.abs(m[2] - 550) < 4, 'letak teks ' + m); assert.equal(t.length, 2); assert.equal(o.fnArray.filter(f => f === OPS.paintImageXObject).length, 2); assert.ok(fs.statSync(at('geser.pdf')).size < size0 * 1.1, 'ukuran file membengkak'); if (process.env.SHOTS) fs.copyFileSync(at('geser.pdf'), path.join(process.env.SHOTS, 'geser.pdf')); }
  await page.evaluate(() => { document.querySelector('#notes').hidden = false; }); await page.keyboard.press('Control+w');

  // ---------- Update ----------
  await app.evaluate(({ ipcMain, BrowserWindow }) => { for (const k of ['updateDownload']) ipcMain.removeHandler(k); ipcMain.handle('updateDownload', async e => { for (const v of [.2, .6, 1]) { e.sender.send('progress', v); await new Promise(r => setTimeout(r, 120)); } return true; }); ipcMain.removeAllListeners('updateInstall'); ipcMain.on('updateInstall', () => { globalThis.pasang = true; }); BrowserWindow.getAllWindows()[0].webContents.send('update', { version: '9.9.9', current: '1.0.0', notes: ['Fitur baru', 'Perbaikan'] }); });
  await page.waitForSelector('dialog .notes li'); await shot('update'); await page.click('dialog .main'); await page.waitForFunction(() => document.querySelector('dialog')?.innerText.includes('siap dipasang')); await page.click('dialog .main'); await page.waitForTimeout(200); assert.equal(await app.evaluate(() => globalThis.pasang), true);

  // Cetak: pratinjau, lalu lembar yang dikirim ke printer
  await app.evaluate(({ ipcMain }) => { const on = (k, f) => { ipcMain.removeHandler(k); ipcMain.handle(k, f); }; on('printers', () => [{ name: 'Uji', displayName: 'Printer uji', isDefault: true }]); on('printInfo', () => null); on('printSheet', () => {}); on('printGo', (_e, _id, o) => { globalThis.cetak = o; return { ok: true }; }); });
  const sheets = async () => (await app.evaluate(() => globalThis.cetak)).sheets.map(s => (s.kind === 9 && Math.round(s.w) === 827 ? '' : 'salah ') + (s.land ? 'mendatar' : 'tegak'));
  await use('#bPrint'); await page.selectOption('[data-k=scope]', 'all'); await page.waitForSelector('.pv canvas'); await shot('cetak'); await page.click('dialog .main'); await saved('Dikirim ke printer'); assert.deepEqual(await sheets(), ['tegak', 'tegak', 'tegak']);
  await use('#bPrint'); await page.selectOption('[data-k=scope]', 'all'); await page.click('[data-m=multi]'); await page.click('dialog .main'); await page.waitForFunction(() => !document.querySelector('dialog')); await page.waitForTimeout(800); assert.deepEqual(await sheets(), ['mendatar', 'mendatar']);

  // Tab ditutup dan dibuka lagi: kembali ke halaman yang ditandai
  await page.keyboard.press('Control+w'); await page.waitForFunction(() => document.title === 'dok.pdf - PinaPDF');

  if (process.env.LOCKED) { // PDF dengan kata sandi "rahasia"
    spawnSync(electron, ['.', ...flags, process.env.LOCKED], { timeout: 30000 });
    await page.waitForSelector('#pwI'); await page.fill('#pwI', 'salah'); await page.click('dialog .main');
    await page.waitForFunction(() => document.querySelector('dialog')?.innerText.includes('salah'));
    await page.fill('#pwI', 'rahasia'); await page.click('dialog .main');
    await page.waitForFunction(() => document.title.startsWith('kunci.pdf') && document.querySelectorAll('.page canvas').length);
    if (process.env.SHOT2) await page.screenshot({ path: process.env.SHOT2 });
  }
  assert.deepEqual(errors, []);
  console.log('Semua uji lulus');
} catch (e) { console.error('Pesan di layar:', await (await app.firstWindow()).evaluate(() => [document.title, document.querySelector('#toast').innerText, innerWidth + 'x' + innerHeight]).catch(() => '')); if (process.env.SHOTS) await (await app.firstWindow()).screenshot({ path: path.join(process.env.SHOTS, 'gagal.png') }).catch(() => {}); throw e;
} finally { await app.evaluate(({ app }) => app.exit(0)).catch(() => {}); await app.close().catch(() => {}); if (!process.env.KEEP) fs.rmSync(dir, { recursive: true, force: true }); }

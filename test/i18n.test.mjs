// Setiap teks di kode dan index.html harus punya terjemahan Inggris, dan kamus tidak boleh punya sisa.
import fs from 'node:fs'; import * as acorn from 'acorn'; import * as walk from 'acorn-walk';
import { en } from '../renderer/js/en.js';
const keys = new Set(), add = k => keys.add(k);
for (const f of ['renderer/app.js', ...fs.readdirSync('renderer/js').map(x => 'renderer/js/' + x)]) walk.simple(acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }), { TaggedTemplateExpression(n) { if (n.tag.name === 'tr') add(n.quasi.quasis.map(q => q.value.cooked).reduce((s, p, i) => s + `{${i - 1}}` + p)); } });
const html = fs.readFileSync('renderer/index.html', 'utf8').split('<body')[1].replace(/<script[\s\S]*?<\/script>/g, '');
for (const m of html.matchAll(/>([^<>]+)</g)) if (/[a-z]{2}/i.test(m[1])) add(m[1].trim()); for (const m of html.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]+)"/g)) add(m[1]);
const missing = [...keys].filter(k => !(k in en)), unused = Object.keys(en).filter(k => !keys.has(k));
console.log(`${keys.size} teks`, { missing, unused }); if (missing.length) process.exit(1);
// Setiap versi wajib menjelaskan perubahannya, dalam dua bahasa, dan sama dengan catatan rilis di GitHub.
import assert from 'node:assert/strict'; import { changes, since } from '../renderer/js/changes.js'; import { notes } from '../scripts/notes.mjs';
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version; assert.equal(changes[0].v, version, `renderer/js/changes.js belum berisi perubahan versi ${version}`); for (const c of changes) assert.ok(c.id.length && c.id.length === c.en.length, c.v);
assert.equal(fs.readFileSync('RELEASE_NOTES.md', 'utf8').replace(/\r/g, ''), notes, 'jalankan: node scripts/notes.mjs'); assert.deepEqual([since('1.4.0', '1.5.0'), since('', '1.5.0'), since('1.5.0', '1.5.0')].map(x => x.map(c => c.v).join()), ['1.5.0,1.4.1', '1.5.0', '']);

// Setiap teks di kode dan index.html harus punya terjemahan Inggris, dan kamus tidak boleh punya sisa.
import fs from 'node:fs'; import * as acorn from 'acorn'; import * as walk from 'acorn-walk';
import { en } from '../renderer/js/en.js';
const keys = new Set(), add = k => keys.add(k);
for (const f of ['renderer/app.js', ...fs.readdirSync('renderer/js').map(x => 'renderer/js/' + x)]) walk.simple(acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }), { TaggedTemplateExpression(n) { if (n.tag.name === 'tr') add(n.quasi.quasis.map(q => q.value.cooked).reduce((s, p, i) => s + `{${i - 1}}` + p)); } });
const html = fs.readFileSync('renderer/index.html', 'utf8').split('<body')[1].replace(/<script[\s\S]*?<\/script>/g, '');
for (const m of html.matchAll(/>([^<>]+)</g)) if (/[a-z]{2}/i.test(m[1])) add(m[1].trim()); for (const m of html.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]+)"/g)) add(m[1]);
const missing = [...keys].filter(k => !(k in en)), unused = Object.keys(en).filter(k => !keys.has(k));
console.log(`${keys.size} teks`, { missing, unused }); if (missing.length) process.exit(1);

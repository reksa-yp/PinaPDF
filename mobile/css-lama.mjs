// light-dark() baru ada di WebView 123. Di HP lama warnanya diganti variabel biasa yang mengikuti mode gelap sistem.
import fs from 'node:fs'; const f = process.argv[2], light = [], dark = []; let s = fs.readFileSync(f, 'utf8');
s = s.replace(/light-dark\(([^(),]+),\s*([^(),]+)\)/g, (_m, a, b) => { const n = `--ld${light.length}`; light.push(`${n}:${a}`); dark.push(`${n}:${b}`); return `var(${n})`; }); if (s.includes('light-dark(')) throw new Error('masih ada light-dark()');
fs.writeFileSync(f, s.replace('<style>', `<style>\n:root{${light.join(';')}}@media(prefers-color-scheme:dark){:root{${dark.join(';')}}}`));

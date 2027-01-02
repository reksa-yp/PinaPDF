// Menghapus huruf dari isi halaman PDF bila titik tengahnya berada di dalam kotak tertentu.
// Huruf yang dihapus diganti jarak yang sama lebar, jadi teks lain di baris itu tidak bergeser.
const L = window.PDFLib, N = s => L.PDFName.of(s);
const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const WS = new Set([0, 9, 10, 12, 13, 32]), DELIM = new Set([...'()<>[]{}/%'].map(c => c.charCodeAt(0)));

export function* tokens(b) { // { t, v, s, e }: num, name, str, arr, other, op
  let i = 0; const n = b.length;
  const next = () => {
    for (;;) { while (i < n && WS.has(b[i])) i++; if (b[i] === 37) { while (i < n && b[i] !== 10 && b[i] !== 13) i++; } else break; } if (i >= n) return null; const s = i, c = b[i];
    if (c === 40) { const v = []; let d = 1; i++; while (i < n) { let x = b[i++]; if (x === 92) { x = b[i++]; const m = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 }[x]; if (m) v.push(m); else if (x >= 48 && x <= 55) { let o = x - 48; for (let k = 0; k < 2 && b[i] >= 48 && b[i] <= 55; k++) o = o * 8 + b[i++] - 48; v.push(o & 255); } else if (x === 13) { if (b[i] === 10) i++; } else if (x !== 10) v.push(x); } else if (x === 40) { d++; v.push(x); } else if (x === 41) { if (!--d) break; v.push(x); } else v.push(x); } return { t: 'str', v, s, e: i }; }
    if (c === 60 && b[i + 1] !== 60) { let h = ''; i++; while (i < n && b[i] !== 62) { if (!WS.has(b[i])) h += String.fromCharCode(b[i]); i++; } i++; if (h.length % 2) h += '0'; const v = []; for (let k = 0; k < h.length; k += 2) v.push(parseInt(h.slice(k, k + 2), 16)); return { t: 'str', v, s, e: i }; }
    if (c === 60) { i += 2; for (;;) { const t = next(); if (!t || t.t === 'end>') break; } return { t: 'other', s, e: i }; } if (c === 62) { i += b[i + 1] === 62 ? 2 : 1; return { t: 'end>', s, e: i }; }
    if (c === 91) { i++; const v = []; for (;;) { const t = next(); if (!t || t.t === 'end]') break; v.push(t); } return { t: 'arr', v, s, e: i }; } if (c === 93) { i++; return { t: 'end]', s, e: i }; }
    if (c === 47) { i++; while (i < n && !WS.has(b[i]) && !DELIM.has(b[i])) i++; return { t: 'name', v: String.fromCharCode(...b.subarray(s + 1, i)).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), s, e: i }; }
    if (c === 123 || c === 125 || c === 41) { i++; return { t: 'other', s, e: i }; }
    while (i < n && !WS.has(b[i]) && !DELIM.has(b[i])) i++; const w = String.fromCharCode(...b.subarray(s, i)); return /^[+-]?(\d+\.?\d*|\.\d+)(-\d+)?$/.test(w) ? { t: 'num', v: parseFloat(w), s, e: i } : { t: 'op', v: w, s, e: i };
  };
  for (let t; (t = next());) {
    if (t.t === 'op' && t.v === 'ID') { i++; while (i < n && !(WS.has(b[i]) && b[i + 1] === 69 && b[i + 2] === 73 && (i + 3 >= n || WS.has(b[i + 3])))) i++; i += 3; t = { t: 'op', v: 'EI', s: t.s, e: i }; } yield t;
  }
}
const num = o => o instanceof L.PDFNumber ? o.asNumber() : null;
async function metrics(dict, std) { // (bytes) => [[kode, panjang, lebar, spasi?]], lebar relatif terhadap ukuran huruf
  const ctx = dict.context, get = (d, k) => { const o = d?.get(N(k)); return o && ctx.lookup(o); }, type = get(dict, 'Subtype')?.asString?.() || get(dict, 'Subtype')?.toString();
  if (type === '/Type0') {
    if (!/^\/Identity-H$/.test(String(get(dict, 'Encoding')))) throw new Error('encoding'); const df = ctx.lookup(get(dict, 'DescendantFonts').get(0)), dw = num(get(df, 'DW')) ?? 1000, W = get(df, 'W'), map = new Map();
    if (W) for (let i = 0; i < W.size();) { const a = num(ctx.lookup(W.get(i))), x = ctx.lookup(W.get(i + 1)); if (x instanceof L.PDFArray) { for (let k = 0; k < x.size(); k++) map.set(a + k, num(ctx.lookup(x.get(k)))); i += 2; } else { const w = num(ctx.lookup(W.get(i + 2))); for (let k = a; k <= num(x) && k - a < 70000; k++) map.set(k, w); i += 3; } }
    return b => { const o = []; for (let i = 0; i + 1 < b.length; i += 2) { const c = b[i] << 8 | b[i + 1]; o.push([i, 2, (map.get(c) ?? dw) / 1000, false]); } return o; };
  }
  const W = get(dict, 'Widths'), f0 = num(get(dict, 'FirstChar')) || 0, miss = num(get(get(dict, 'FontDescriptor'), 'MissingWidth')) || 0; let k = .001, width;
  if (type === '/Type3') k = Math.abs(num(ctx.lookup(get(dict, 'FontMatrix').get(0)))); if (W) { const w = []; for (let i = 0; i < W.size(); i++) w.push(num(ctx.lookup(W.get(i))) || 0); width = c => (w[c - f0] ?? miss) * k; }
  else { const f = await std(String(get(dict, 'BaseFont')).slice(1)), cs = new Set(f.getCharacterSet()); width = c => cs.has(c) ? f.widthOfTextAtSize(String.fromCharCode(c), 1000) / 1000 : .5; }
  return b => b.map((c, i) => [i, 1, width(c), c === 32]);
}
let scratch = null; async function std(name) { scratch ??= await L.PDFDocument.create(); const b = /bold/i.test(name), i = /ital|obli/i.test(name), s = /cour/i.test(name) ? ['Courier', 'CourierBold', 'CourierOblique', 'CourierBoldOblique'] : /tim|serif|roman/i.test(name) ? ['TimesRoman', 'TimesRomanBold', 'TimesRomanItalic', 'TimesRomanBoldItalic'] : ['Helvetica', 'HelveticaBold', 'HelveticaOblique', 'HelveticaBoldOblique']; return scratch.embedFont(L.StandardFonts[s[(b ? 1 : 0) + (i ? 2 : 0)]]); }

// boxes: [{x,y,w,h,ang}] dalam koordinat PDF. Hasil: jumlah huruf terhapus untuk tiap kotak.
export async function eraseText(out, page, boxes) {
  const node = page.node, ctx = out.context; node.normalize(); const C = node.Contents(), parts = []; if (!C) return boxes.map(() => 0);
  for (let i = 0; i < C.size(); i++) { const s = ctx.lookup(C.get(i)); parts.push(s instanceof L.PDFRawStream ? L.decodePDFRawStream(s).decode() : s.getUnencodedContents()); }
  const total = parts.reduce((a, p) => a + p.length + 1, 0), b = new Uint8Array(total); let at = 0; for (const p of parts) { b.set(p, at); at += p.length; b[at++] = 10; }
  const fontsDict = ctx.lookup(node.Resources()?.get(N('Font'))), fonts = new Map(), hits = boxes.map(() => 0), edges = boxes.map(o => { const r = o.ang * Math.PI / 180; return { ...o, c: Math.cos(r), s: Math.sin(r) }; });
  const inside = (x, y) => edges.findIndex(o => { const dx = x - o.x, dy = y - o.y, u = dx * o.c + dy * o.s, v = dy * o.c - dx * o.s; return u >= 0 && u <= o.w && v >= 0 && v <= o.h; });
  let g = { m: [1, 0, 0, 1, 0, 0], tc: 0, tw: 0, tz: 1, tl: 0, rise: 0, fs: 0, font: null }, tm = null, lm = null, args = []; const stack = [], chunks = [], enc = new TextEncoder(); let copied = 0;
  const nl = (x, y) => { lm = mul([1, 0, 0, 1, x, y], lm); tm = lm; }, hex = v => '<' + v.map(c => c.toString(16).padStart(2, '0')).join('') + '>';
  async function font(name) { if (!fonts.has(name)) { const d = fontsDict && ctx.lookup(fontsDict.get(N(name))); if (!d) throw new Error('font'); fonts.set(name, await metrics(d, std)); } return fonts.get(name); }
  async function showText(list) { // hasil: isi TJ baru, atau null bila tidak ada yang dihapus
    const f = await font(g.font), o = []; let run = [], gone = false, gap = 0; const end = () => { if (run.length) o.push(hex(run)); run = []; }, fill = () => { if (gap) { o.push((-gap).toFixed(3)); gap = 0; } };
    for (const t of list) { if (t.t === 'num') { end(); gap -= t.v; tm = mul([1, 0, 0, 1, -t.v / 1000 * g.fs * g.tz, 0], tm); continue; } if (t.t !== 'str') continue;
      for (const [i, n, w, sp] of f(t.v)) { const adv = w * g.fs + g.tc + (sp ? g.tw : 0), q = mul(tm, g.m), cx = w * g.fs * g.tz / 2, cy = g.rise + g.fs * .25, k = inside(cx * q[0] + cy * q[2] + q[4], cx * q[1] + cy * q[3] + q[5]); tm = mul([1, 0, 0, 1, adv * g.tz, 0], tm);
        if (k >= 0 && g.fs) { hits[k]++; gone = true; end(); gap += adv * 1000 / g.fs; } else { if (gap) { end(); fill(); } run.push(...t.v.slice(i, i + n)); } } }
    end(); fill(); return gone ? `[${o.join(' ')}] TJ` : null;
  }
  for (const t of tokens(b)) {
    if (t.t !== 'op') { args.push(t); continue; } const a = args.map(x => x.v), from = args[0]?.s ?? t.s; args = []; let rep = null;
    switch (t.v) {
      case 'q': stack.push(g); g = { ...g }; break; case 'Q': g = stack.pop() || g; break; case 'cm': g.m = mul(a, g.m); break; case 'BT': tm = lm = [1, 0, 0, 1, 0, 0]; break;
      case 'Tc': g.tc = a[0]; break; case 'Tw': g.tw = a[0]; break; case 'Tz': g.tz = a[0] / 100; break; case 'TL': g.tl = a[0]; break; case 'Ts': g.rise = a[0]; break; case 'Tf': [g.font, g.fs] = a; break;
      case 'gs': { const d = ctx.lookup(ctx.lookup(node.Resources()?.get(N('ExtGState')))?.get(N(a[0])))?.get(N('Font')); if (d) throw new Error('gs font'); break; }
      case 'Tm': tm = lm = a; break; case 'Td': nl(a[0], a[1]); break; case 'TD': g.tl = -a[1]; nl(a[0], a[1]); break; case 'T*': nl(0, -g.tl); break;
      case 'Tj': rep = await showText([{ t: 'str', v: a[0] }]); break; case 'TJ': rep = await showText(a[0]); break;
      case "'": nl(0, -g.tl); rep = await showText([{ t: 'str', v: a[0] }]); if (rep) rep = 'T* ' + rep; break; case '"': g.tw = a[0]; g.tc = a[1]; nl(0, -g.tl); rep = await showText([{ t: 'str', v: a[2] }]); if (rep) rep = `${a[0]} Tw ${a[1]} Tc T* ${rep}`; break;
    }
    if (rep) { chunks.push(b.subarray(copied, from), enc.encode(' ' + rep + ' ')); copied = t.e; }
  }
  if (chunks.length) { chunks.push(b.subarray(copied)); const r = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0)); let p = 0; for (const c of chunks) { r.set(c, p); p += c.length; } node.set(N('Contents'), ctx.obj([ctx.register(ctx.flateStream(r))])); }
  return hits;
}

// Membuang semua teks dari halaman, termasuk yang berada di dalam grup, supaya sisanya bisa dipakai sebagai latar slide
export function dropText(out, page) {
  const ctx = out.context, done = new Set();
  const clean = b => { const o = []; let at = 0, a = null; for (const t of tokens(b)) { if (t.t !== 'op') { a ??= t.s; continue; } if (t.v === 'Tj' || t.v === 'TJ' || t.v === "'" || t.v === '"') { o.push(b.subarray(at, a ?? t.s), new Uint8Array([32])); at = t.e; } a = null; } if (!o.length) return null; o.push(b.subarray(at)); const r = new Uint8Array(o.reduce((n, c) => n + c.length, 0)); let p = 0; for (const c of o) { r.set(c, p); p += c.length; } return r; };
  const forms = res => { const xo = res && ctx.lookup(ctx.lookup(res)?.get(N('XObject'))); if (!xo?.entries) return; for (const [, ref] of xo.entries()) { const key = String(ref); if (done.has(key)) continue; done.add(key); const s = ctx.lookup(ref); if (!(s instanceof L.PDFRawStream) || String(s.dict.get(N('Subtype'))) !== '/Form') continue; forms(s.dict.get(N('Resources')));
    const r = clean(L.decodePDFRawStream(s).decode()); if (r && ref instanceof L.PDFRef) { const d = {}; for (const [k, v] of s.dict.entries()) if (!/^\/(Filter|DecodeParms|Length)$/.test(String(k))) d[String(k).slice(1)] = v; ctx.assign(ref, ctx.flateStream(r, d)); } } };
  const node = page.node; node.normalize(); forms(node.Resources()); const C = node.Contents(), parts = []; if (!C) return; for (let i = 0; i < C.size(); i++) { const s = ctx.lookup(C.get(i)); parts.push(s instanceof L.PDFRawStream ? L.decodePDFRawStream(s).decode() : s.getUnencodedContents()); }
  const b = new Uint8Array(parts.reduce((n, p) => n + p.length + 1, 0)); let at = 0; for (const p of parts) { b.set(p, at); at += p.length; b[at++] = 10; } const r = clean(b); if (r) node.set(N('Contents'), ctx.obj([ctx.register(ctx.flateStream(r))]));
}

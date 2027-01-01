// Fungsi Array yang belum ada di mesin versi Windows 7 (Chromium 108).
for (const [k, f] of Object.entries({
  with(i, v) { const a = [...this]; a[i < 0 ? a.length + i : i] = v; return a; },
  toSpliced(...x) { const a = [...this]; a.splice(...x); return a; },
  toSorted(f) { return [...this].sort(f); },
  toReversed() { return [...this].reverse(); }
})) if (!Array.prototype[k]) Object.defineProperty(Array.prototype, k, { value: f, configurable: true, writable: true });

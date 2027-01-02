#!/bin/sh
# Menyusun mobile/www: layar HP + mesin dan fitur dari renderer/. Jalankan "npm ci" dulu supaya renderer/lib ada.
#   mobile/build.sh              untuk APK
#   mobile/build.sh <renderer> demo   untuk dicoba di browser, dengan file contoh
set -e; cd "$(dirname "$0")"; R=${1:-../renderer}; rm -rf www; mkdir -p www/engine www/lib/tesseract www/font
cp index.html *.js www/; cp -r img www/; cp "$R"/js/*.js "$R/compat.js" www/engine/
for f in join compress reader thumbs tools edit comments view help print printer welcome; do rm -f www/engine/$f.js; done; cp bridge/*.js www/engine/
for f in pdf-lib.min.js pdf.min.js pdf.worker.min.js jszip.min.js docx-preview.min.js exceljs.min.js pptxgen.min.js; do cp "$R/lib/$f" www/lib/; done
cp "$R/lib/docx.mjs" www/lib/docx.js; sed -i 's#lib/docx.mjs#lib/docx.js#' www/engine/*.js; cp "$R"/lib/LICENSE* www/lib/
cp "$R"/lib/tesseract/*.js "$R"/lib/tesseract/LICENSE* www/lib/tesseract/; cp "$R/lib/fonts/onest-latin-wght-normal.woff2" www/font/onest.woff2; cp "$R/lib/fonts/gabarito-latin-wght-normal.woff2" www/font/gabarito.woff2; cp "$R"/lib/fonts/LICENSE* www/font/
# OCR: isi kamus diserahkan langsung ke mesin, karena file .gz di dalam APK bisa terbongkar sendiri
sed -i 's/t:t\.data}))\.join("+")/t:t.code})).join("+")/' www/lib/tesseract/worker.min.js; grep -q 't:t.code' www/lib/tesseract/worker.min.js
if [ "$2" = demo ]; then
  for l in ind eng; do printf "export default '%s';" "$(base64 -w0 "$R/lib/tesseract/$l.traineddata.gz")" > www/lib/tesseract/$l.js; done
  ISI="Uint8Array.from(atob((await import(LIB + 'tesseract/' + code + '.js')).default), c => c.charCodeAt(0))"
else
  rm www/samples.js www/img/foto-*.jpg; for l in ind eng; do cp "$R/lib/tesseract/$l.traineddata.gz" www/lib/tesseract/$l.bin; done; cp -r "$R/lib/cmaps" "$R/lib/standard_fonts" www/lib/
  ISI="new Uint8Array(await (await fetch(LIB + 'tesseract/' + code + '.bin')).arrayBuffer())"; node css-lama.mjs www/index.html; sed -i '/^<section id="about">/d' www/index.html
fi
sed -i "s#(lang.value.split('+'), 1,#(await Promise.all(lang.value.split('+').map(async code => ({ code, data: $ISI }))), 1,#" www/engine/ocr.js; grep -q "code, data:" www/engine/ocr.js
sed -i 's/\[tr`Letak`, d.path || tr`Belum disimpan`\], //' www/engine/docinfo.js; ! grep -q 'Letak' www/engine/docinfo.js
# terjemah.js yang mengurus teks tetap di halaman
python3 - www/engine/i18n.js <<'P'
import sys,re; f=sys.argv[1]; s=open(f).read(); n=re.sub(r"if \(lang === 'en'\) \{ // teks tetap.*?\n\}\n", '', s, flags=re.S); assert n!=s; open(f,'w').write(n)
P

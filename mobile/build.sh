#!/bin/sh
# Menyusun folder siap pakai di mobile/www: layar HP + mesin dan fitur dari renderer/. Tambahkan "demo" supaya OCR jalan tanpa mengambil file .gz
cd "$(dirname "$0")"; R=${1:-../renderer}; rm -rf www; mkdir -p www/engine www/lib/tesseract www/font
cp index.html *.js www/; cp -r img www/; cp $R/js/*.js www/engine/
cd www/engine && rm -f join.js compress.js reader.js thumbs.js tools.js edit.js comments.js view.js help.js print.js printer.js welcome.js && cd ../..; cp bridge/*.js www/engine/
for f in pdf-lib.min.js pdf.min.js pdf.worker.min.js jszip.min.js docx.mjs docx-preview.min.js exceljs.min.js pptxgen.min.js; do cp $R/lib/$f www/lib/; done
cp $R/lib/tesseract/*.js www/lib/tesseract/; cp $R/lib/fonts/onest-latin-wght-normal.woff2 www/font/onest.woff2; cp $R/lib/fonts/gabarito-latin-wght-normal.woff2 www/font/gabarito.woff2
if [ "$2" = demo ]; then
  for l in ind eng; do printf "export default '%s';" "$(base64 -w0 $R/lib/tesseract/$l.traineddata.gz)" > www/lib/tesseract/$l.js; done
  sed -i "s#(lang.value.split('+'), 1,#(await Promise.all(lang.value.split('+').map(async code => ({ code, data: Uint8Array.from(atob((await import(LIB + 'tesseract/' + code + '.js')).default), c => c.charCodeAt(0)) }))), 1,#" www/engine/ocr.js; grep -q "data: Uint8Array" www/engine/ocr.js
  sed -i 's/t:t\.data}))\.join("+")/t:t.code})).join("+")/' www/lib/tesseract/worker.min.js; grep -q 't:t.code' www/lib/tesseract/worker.min.js || exit 1
  mv www/lib/docx.mjs www/lib/docx.js; sed -i 's#lib/docx.mjs#lib/docx.js#' www/engine/*.js
else cp $R/lib/tesseract/*.gz www/lib/tesseract/; cp -r $R/lib/cmaps $R/lib/standard_fonts www/lib/; fi

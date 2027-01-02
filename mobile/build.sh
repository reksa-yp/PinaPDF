#!/bin/sh
# Menyusun folder siap pakai di mobile/www: layar HP + mesin PDF dari renderer/
cd "$(dirname "$0")"; R=${1:-../renderer}; rm -rf www; mkdir -p www/engine www/lib www/font
cp index.html app.js edit.js samples.js www/; cp -r img www/; for f in core ui erase images markup optimize i18n en; do cp $R/js/$f.js www/engine/; done
cp $R/lib/pdf-lib.min.js $R/lib/pdf.min.js $R/lib/pdf.worker.min.js www/lib/; cp $R/lib/fonts/onest-latin-wght-normal.woff2 www/font/onest.woff2; cp $R/lib/fonts/gabarito-latin-wght-normal.woff2 www/font/gabarito.woff2

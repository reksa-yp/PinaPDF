<img src="build/logo.png" width="160" alt="PinaPDF">

# PinaPDF

Free PDF reader, editor and file combiner for Windows. Files are processed on your own computer. The internet is only used to check for updates.

Aplikasi Windows gratis untuk membaca, mengedit, dan menggabungkan PDF. Bahasa Indonesia bisa dipilih saat memasang atau lewat tombol bahasa di aplikasi.

## Features

- **Read:** tabs, thumbnails, zoom, text search, bookmarks, password-protected PDFs, printing.
- **Edit:** click existing text to change it, drag text and images to move them, add or delete images, add text, boxes, lines and covers, signature.
- **Forms:** fill in text boxes, check boxes, options and lists.
- **Comment:** highlight, underline, strike through, sticky notes with replies, pen and stamps. Saved as standard PDF annotations, so they stay editable here and in other PDF apps.
- **View:** one or two pages side by side, night mode, full screen.
- **Print:** scaling, posters, several pages per sheet, booklets, two-sided, odd or even pages, reverse order, grayscale, with or without comments, and several PDFs at once.
- **Pages:** select, reorder, rotate, delete, duplicate, insert and split. Add page numbers, headers, footers, blank pages or a watermark.
- **Convert:** PDF to Word, Excel, PowerPoint, text, JPG or PNG, and extract images. Word and Excel to PDF, and older Office files when Microsoft Office or LibreOffice is installed.
- **PinaPDF printer:** print from any program and the result opens in PinaPDF. Windows 10 and 11, turned on under Tools.
- **Password:** lock a copy with AES-256, or remove a password you know.
- **Compress PDF:** one or many files, in three levels or to a target size such as 2 MB. Text stays sharp and searchable. Also in the right-click menu for PDFs.
- **OCR:** recognizes Indonesian and English text in scans, offline.
- **Combine:** PDF, Word, Excel, PowerPoint, JPG, PNG, WebP, GIF, BMP and TXT. Select files in File Explorer, right-click, **Combine with PinaPDF**. On Windows 11 it is under **Show more options** (Shift + right-click).
- **Notes:** collect text and snapshots by topic and export them to Word or TXT.

## Windows versions

| File | For |
| --- | --- |
| `PinaPDF-Setup-x.y.z.exe` | Windows 10 and 11, 64-bit |
| `PinaPDF-Setup-Win7-x.y.z.exe` | Windows 7 and 8 (32-bit or 64-bit), and 32-bit Windows 10 |

The Windows 7 version has the same features except the PinaPDF printer on Windows 7 and 8, and runs on Electron 22, the last version that supports Windows 7. That engine no longer gets security fixes, so only open PDFs you trust with it.

## Limits

- Locked PDFs must be unlocked before they can be changed or combined. That needs the password, and PDFs restricted by their author stay restricted.
- PDF to PowerPoint keeps text, tables and images editable. Lines and shapes become the slide background.
- PDF to Word or Excel rebuilds the layout from positions on the page, so complex pages need a check. Scans need OCR first.
- Without Microsoft Office or LibreOffice, Word and Excel files are laid out by PinaPDF itself and can look slightly different. Excel charts are left out.
- Text editing works line by line and uses Arial, Times New Roman or Courier New, adjusted to the original width. Non-Latin text is not supported yet.
- A cover removes the text below it, not images below it. For scans, use Flatten afterwards.
- After saving and reopening, signatures, added text and shapes are part of the page. Comments stay editable.
- Pages are sent to the printer as images, up to 600 DPI.
- Images inside grouped graphics, and images that fill the whole page, cannot be moved.
- Reordering, deleting or combining pages drops the outline and form fields of the source PDF.
- Signatures are images, not certified digital signatures.

## Run from source

```
npm install
npm start
```

## Build and release

Every push to `main` builds and tests the installer in GitHub Actions. To release, update `version` in `package.json` and `RELEASE_NOTES.md`, then push a matching tag. Installed copies will offer the update.

```
git tag v1.0.0
git push origin v1.0.0
```

| Folder | Contents |
| --- | --- |
| `electron/` | Window, file access, settings and updates |
| `renderer/` | Interface. Text lives in the code in Indonesian, English in `js/en.js` |
| `helper/` | Right-click menu, Office conversion and the PinaPDF printer |
| `build/` | Logo and installer |
| `test/` | App, translation, installer and update tests |

Uses [Electron](https://www.electronjs.org), [PDF.js](https://mozilla.github.io/pdf.js/), [Tesseract.js](https://tesseract.projectnaptha.com) and [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) (Apache 2.0), [pdf-lib](https://github.com/cantoo-scribe/pdf-lib), [docx](https://docx.js.org), [ExcelJS](https://github.com/exceljs/exceljs), [PptxGenJS](https://gitbrent.github.io/PptxGenJS/), [JSZip](https://stuk.github.io/jszip/) and [electron-updater](https://www.electron.build/auto-update) (MIT), and the Onest and Gabarito fonts (OFL).

Powered by ASKER. Support the developer: [saweria.co/reksayp](https://saweria.co/reksayp)

<img src="build/logo.png" width="160" alt="PinaPDF">

# PinaPDF

Free PDF reader, editor and file combiner for Windows. Files are processed on your own computer. The internet is only used to check for updates.

Aplikasi Windows gratis untuk membaca, mengedit, dan menggabungkan PDF. Bahasa Indonesia bisa dipilih saat memasang atau lewat tombol bahasa di aplikasi.

## Features

- **Read:** tabs, thumbnails, zoom, text search, bookmarks, password-protected PDFs, printing.
- **Edit:** click existing text to change it, drag text and images to move them, add or delete images, add text, boxes, lines and covers, pen, highlighter, signature.
- **Pages:** select, reorder, rotate, delete, duplicate, insert and split.
- **Compress PDF:** one or many files, in three levels or to a target size such as 2 MB. Text stays sharp and searchable. Also in the right-click menu for PDFs.
- **OCR:** recognizes Indonesian and English text in scans, offline.
- **Combine:** PDF, JPG, PNG, WebP, GIF, BMP and TXT. Select files in File Explorer, right-click, **Combine with PinaPDF**. On Windows 11 it is under **Show more options** (Shift + right-click).
- **Notes:** collect text and snapshots by topic and export them to Word or TXT.

## Windows versions

| File | For |
| --- | --- |
| `PinaPDF-Setup-x.y.z.exe` | Windows 10 and 11, 64-bit |
| `PinaPDF-Setup-Win7-x.y.z.exe` | Windows 7 and 8 (32-bit or 64-bit), and 32-bit Windows 10 |

The Windows 7 version has the same features but runs on Electron 22, the last version that supports Windows 7. That engine no longer gets security fixes, so only open PDFs you trust with it.

## Limits

- Locked PDFs can be read, not changed or combined.
- Text editing works line by line and uses Arial, Times New Roman or Courier New, adjusted to the original width. Non-Latin text is not supported yet.
- A cover removes the text below it, not images below it. For scans, use Flatten afterwards.
- After saving and reopening, strokes, signatures and shapes are part of the page.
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
| `helper/` | Collects the files chosen in the right-click menu |
| `build/` | Logo and installer |
| `test/` | App, translation, installer and update tests |

Uses [Electron](https://www.electronjs.org), [PDF.js](https://mozilla.github.io/pdf.js/) and [Tesseract.js](https://tesseract.projectnaptha.com) (Apache 2.0), [pdf-lib](https://pdf-lib.js.org), [docx](https://docx.js.org) and [electron-updater](https://www.electron.build/auto-update) (MIT), and the Onest and Gabarito fonts (OFL).

Powered by ASKER. Support the developer: [saweria.co/reksayp](https://saweria.co/reksayp)

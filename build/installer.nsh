; Bahasa: pilihan di awal installer disimpan di registry dan dipakai aplikasi serta menu klik kanan.
; Menu klik kanan dipasang pada "*" dengan filter AppliesTo supaya pilihan campuran (gambar + PDF) tetap bisa.
!define PINA_VERB "Software\Classes\*\shell\PinaPDF.Combine"
!define PINA_VERB2 "Software\Classes\*\shell\PinaPDF.Compress"
!define PINA_KEY "Software\PinaPDF"

!macro preInit
  !ifndef PINA_WIN7
    ${IfNot} ${AtLeastWin10}
      MessageBox MB_OK|MB_ICONINFORMATION "This version needs Windows 10 or 11. For older Windows, download PinaPDF-Setup-Win7.$\r$\n$\r$\nVersi ini untuk Windows 10 dan 11. Untuk Windows lama, unduh PinaPDF-Setup-Win7." /SD IDOK
      Quit
    ${EndIf}
  !endif
  ; Bawaan bahasa Inggris. Bila PinaPDF sudah pernah dipasang, bahasa yang lama yang ditawarkan.
  StrCpy $LANGUAGE 1033
  ReadRegStr $0 HKCU "${PINA_KEY}" "Language"
  StrCmp $0 "id" 0 +2
  StrCpy $LANGUAGE 1057
!macroend

!macro customInstall
  StrCpy $0 "en"
  StrCpy $1 "Combine with PinaPDF"
  StrCpy $2 "Compress with PinaPDF"
  StrCmp $LANGUAGE 1057 0 +4
  StrCpy $0 "id"
  StrCpy $1 "Combine dengan PinaPDF"
  StrCpy $2 "Kompres dengan PinaPDF"
  WriteRegStr HKCU "${PINA_KEY}" "Language" "$0"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "" "$1"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "Icon" '"$INSTDIR\PinaPDF.exe",0'
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "MultiSelectModel" "Player"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "AppliesTo" "System.FileExtension:=.pdf OR System.FileExtension:=.jpg OR System.FileExtension:=.jpeg OR System.FileExtension:=.png OR System.FileExtension:=.webp OR System.FileExtension:=.gif OR System.FileExtension:=.bmp OR System.FileExtension:=.txt OR System.FileExtension:=.docx OR System.FileExtension:=.xlsx OR System.FileExtension:=.doc OR System.FileExtension:=.xls OR System.FileExtension:=.pptx OR System.FileExtension:=.ppt"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}\command" "" '"$INSTDIR\PinaPDF-Combine.exe" "%1"'
  WriteRegStr SHELL_CONTEXT "${PINA_VERB2}" "" "$2"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB2}" "Icon" '"$INSTDIR\PinaPDF.exe",0'
  WriteRegStr SHELL_CONTEXT "${PINA_VERB2}" "MultiSelectModel" "Player"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB2}" "AppliesTo" "System.FileExtension:=.pdf"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB2}\command" "" '"$INSTDIR\PinaPDF-Combine.exe" --compress "%1"'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  DeleteRegKey SHELL_CONTEXT "${PINA_VERB}"
  DeleteRegKey SHELL_CONTEXT "${PINA_VERB2}"
  ${ifNot} ${isUpdated}
    ReadRegStr $0 HKCU "${PINA_KEY}" "Printer"
    StrCmp $0 "1" 0 +2
    ExecWait '"$LOCALAPPDATA\PinaPDF\PinaPDF-Printer.exe" --printer-off'
    Delete "$LOCALAPPDATA\PinaPDF\PinaPDF-Printer.exe"
    Delete "$LOCALAPPDATA\PinaPDF\PinaPDF-Printer.exe.config"
    RMDir /r "$LOCALAPPDATA\PinaPDF\printer"
    RMDir /r "$LOCALAPPDATA\PinaPDF\printed"
    DeleteRegKey HKCU "${PINA_KEY}"
  ${endif}
  RMDir /r "$LOCALAPPDATA\PinaPDF\queue"
  RMDir /r "$LOCALAPPDATA\PinaPDF\queue-compress"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

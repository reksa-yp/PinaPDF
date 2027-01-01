; Bahasa: pilihan di awal installer disimpan di registry dan dipakai aplikasi serta menu klik kanan.
; Menu klik kanan dipasang pada "*" dengan filter AppliesTo supaya pilihan campuran (gambar + PDF) tetap bisa.
!define PINA_VERB "Software\Classes\*\shell\PinaPDF.Combine"
!define PINA_KEY "Software\PinaPDF"

!macro preInit
  ; Bawaan bahasa Inggris. Bila PinaPDF sudah pernah dipasang, bahasa yang lama yang ditawarkan.
  StrCpy $LANGUAGE 1033
  ReadRegStr $0 HKCU "${PINA_KEY}" "Language"
  StrCmp $0 "id" 0 +2
  StrCpy $LANGUAGE 1057
!macroend

!macro customInstall
  StrCpy $0 "en"
  StrCpy $1 "Combine with PinaPDF"
  StrCmp $LANGUAGE 1057 0 +3
  StrCpy $0 "id"
  StrCpy $1 "Combine dengan PinaPDF"
  WriteRegStr HKCU "${PINA_KEY}" "Language" "$0"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "" "$1"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "Icon" '"$INSTDIR\PinaPDF.exe",0'
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "MultiSelectModel" "Player"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "AppliesTo" "System.FileExtension:=.pdf OR System.FileExtension:=.jpg OR System.FileExtension:=.jpeg OR System.FileExtension:=.png OR System.FileExtension:=.webp OR System.FileExtension:=.gif OR System.FileExtension:=.bmp OR System.FileExtension:=.txt"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}\command" "" '"$INSTDIR\PinaPDF-Combine.exe" "%1"'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  DeleteRegKey SHELL_CONTEXT "${PINA_VERB}"
  ${ifNot} ${isUpdated}
    DeleteRegKey HKCU "${PINA_KEY}"
  ${endif}
  RMDir /r "$LOCALAPPDATA\PinaPDF\queue"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

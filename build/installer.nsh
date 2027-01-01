; Menu klik kanan "Combine dengan PinaPDF" di File Explorer.
; Dipasang pada "*" dengan filter AppliesTo supaya pilihan campuran (gambar + PDF) tetap bisa.
!define PINA_VERB "Software\Classes\*\shell\PinaPDF.Combine"

!macro customInstall
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "" "Combine dengan PinaPDF"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "Icon" '"$INSTDIR\PinaPDF.exe",0'
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "MultiSelectModel" "Player"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}" "AppliesTo" "System.FileExtension:=.pdf OR System.FileExtension:=.jpg OR System.FileExtension:=.jpeg OR System.FileExtension:=.png OR System.FileExtension:=.webp OR System.FileExtension:=.gif OR System.FileExtension:=.bmp OR System.FileExtension:=.txt"
  WriteRegStr SHELL_CONTEXT "${PINA_VERB}\command" "" '"$INSTDIR\PinaPDF-Combine.exe" "%1"'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  DeleteRegKey SHELL_CONTEXT "${PINA_VERB}"
  RMDir /r "$LOCALAPPDATA\PinaPDF\queue"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

@echo off
rem Windows 7 hanya punya .NET 3.5 bawaan, jadi program ini dibuat untuk .NET 2.0. Di Windows 10 tetap jalan lewat .NET 4 (lihat file .config).
if not exist "%~dp0out" mkdir "%~dp0out"
if not exist "%~dp0out\net20" powershell -NoProfile -Command "$ErrorActionPreference='Stop'; Invoke-WebRequest https://www.nuget.org/api/v2/package/Microsoft.NETFramework.ReferenceAssemblies.net20/1.0.3 -OutFile '%~dp0out\net20.zip'; Expand-Archive '%~dp0out\net20.zip' '%~dp0out\net20'" || exit /b 1
set REF=%~dp0out\net20\build\.NETFramework\v2.0
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /noconfig /nostdlib /optimize /target:winexe /platform:anycpu /reference:"%REF%\mscorlib.dll" /reference:"%REF%\System.dll" /reference:"%REF%\System.Drawing.dll" /win32icon:"%~dp0..\build\icon.ico" /out:"%~dp0out\PinaPDF-Combine.exe" "%~dp0Combine.cs" "%~dp0Printer.cs" "%~dp0Office.cs" "%~dp0Print.cs"

@echo off
rem Memakai compiler C# bawaan Windows (.NET Framework 4), tidak perlu memasang SDK.
if not exist "%~dp0out" mkdir "%~dp0out"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /optimize /target:winexe /win32icon:"%~dp0..\build\icon.ico" /out:"%~dp0out\PinaPDF-Combine.exe" "%~dp0Combine.cs" "%~dp0Printer.cs" "%~dp0Office.cs" "%~dp0Print.cs"

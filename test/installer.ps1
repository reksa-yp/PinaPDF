# Memasang hasil installer di Windows, lalu memakai menu klik kanan yang sebenarnya lewat Explorer Shell.
$ErrorActionPreference = 'Stop'
function Fail($m) { Write-Host "GAGAL: $m"; exit 1 }
function Wait-Title($want) {
  for ($i = 0; $i -lt 60; $i++) {
    $t = @(Get-Process PinaPDF -ErrorAction SilentlyContinue | Where-Object MainWindowTitle | ForEach-Object MainWindowTitle)
    if ($t -contains $want) { Write-Host "OK: jendela '$want'"; return }
    Start-Sleep -Milliseconds 500
  }
  Fail "judul '$want' tidak muncul, yang ada: $($t -join ' | ')"
}
function Stop-App { Get-Process PinaPDF -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep 2 }

$out = if ($env:PINA_DIST) { $env:PINA_DIST } else { 'dist' }
$setup = (Get-ChildItem $out\PinaPDF-Setup-*.exe)[0].FullName
Start-Process $setup -ArgumentList '/S' -Wait
Stop-App
$key = 'Registry::HKEY_CURRENT_USER\Software\Classes\*\shell\PinaPDF.Combine'
if (-not (Test-Path -LiteralPath $key)) { Fail 'menu klik kanan tidak terdaftar' }
$cmd = (Get-Item -LiteralPath "$key\command").GetValue('')
Write-Host "Perintah: $cmd"
$app = Split-Path ($cmd -split '"')[1]
foreach ($f in 'PinaPDF.exe', 'PinaPDF-Combine.exe') { if (-not (Test-Path "$app\$f")) { Fail "$f tidak terpasang" } }

Stop-App
$dir = Join-Path $env:TEMP 'uji pinapdf'
New-Item -ItemType Directory -Force $dir | Out-Null
Add-Type -AssemblyName System.Drawing
1..20 | ForEach-Object { $b = New-Object Drawing.Bitmap 200, 100; $b.Save("$dir\foto $_.jpg", [Drawing.Imaging.ImageFormat]::Jpeg); $b.Dispose() }
Set-Content "$dir\catatan.txt" 'Halo'
Set-Content "$dir\lain.zip" 'bukan untuk digabung'

$menu = 'Combine with PinaPDF' # bawaan: bahasa Inggris
$shell = New-Object -ComObject Shell.Application
$folder = $shell.NameSpace($dir)
$names = { param($n) @($folder.ParseName($n).Verbs() | ForEach-Object Name) }
if ((& $names 'foto 1.jpg') -notcontains $menu) { Fail 'menu tidak muncul di JPG' }
if ((& $names 'catatan.txt') -notcontains $menu) { Fail 'menu tidak muncul di TXT' }
if ((& $names 'lain.zip') -contains $menu) { Fail 'menu muncul di ZIP' }
Write-Host 'OK: menu muncul hanya di jenis file yang didukung'

# 20 JPG + 1 TXT dipilih sekaligus, lalu klik menu
$items = $folder.Items(); $items.Filter(0x40, '*.jpg;*.txt')
Write-Host "Dipilih: $($items.Count) file"
$items.InvokeVerbEx('PinaPDF.Combine')
Wait-Title 'Combine 21 files - PinaPDF'

# Saat aplikasi sudah terbuka, pilihan berikutnya ditambahkan ke daftar
$folder.ParseName('foto 3.jpg').InvokeVerbEx('PinaPDF.Combine')
Wait-Title 'Combine 22 files - PinaPDF'
Stop-App

# Kompres: hanya untuk PDF, beberapa file sekaligus
Copy-Item test\contoh.pdf "$dir\a.pdf"; Copy-Item test\contoh.pdf "$dir\b.pdf"
$folder = $shell.NameSpace($dir)
if ((& $names 'a.pdf') -notcontains 'Compress with PinaPDF') { Fail 'menu kompres tidak muncul di PDF' }
if ((& $names 'foto 1.jpg') -contains 'Compress with PinaPDF') { Fail 'menu kompres muncul di JPG' }
$items = $folder.Items(); $items.Filter(0x40, '*.pdf'); $items.InvokeVerbEx('PinaPDF.Compress')
Wait-Title 'Compress 2 files - PinaPDF'
Stop-App

# Printer PinaPDF: pasang, cetak dari program lain, hasilnya terbuka di aplikasi, lalu copot
$helper = "$app\PinaPDF-Combine.exe"
$p = Start-Process $helper -ArgumentList '--printer-on', "`"$app\PinaPDF.exe`"" -Wait:$false -PassThru
if (-not $p.WaitForExit(120000)) { Fail 'memasang printer terlalu lama' }
if ($p.ExitCode) { Fail "printer gagal dipasang, kode $($p.ExitCode)" }
$pr = Get-Printer -Name PinaPDF
Write-Host "Printer: $($pr.DriverName) di $($pr.PortName)"
foreach ($n in 1, 2) {
  "Uji cetak ke $n" | Out-Printer -Name PinaPDF
  $ok = $false
  for ($i = 0; $i -lt 80 -and -not $ok; $i++) { Start-Sleep -Milliseconds 500; $t = @(Get-Process PinaPDF -ErrorAction SilentlyContinue | Where-Object MainWindowTitle | ForEach-Object MainWindowTitle); $ok = [bool]($t -like '*PinaPDF 20*.pdf - PinaPDF') }
  if (-not $ok) { Get-PrintJob -PrinterName PinaPDF | Format-List | Out-String | Write-Host; Get-ChildItem "$env:LOCALAPPDATA\PinaPDF" -Recurse | Out-String | Write-Host; Fail "hasil cetak $n tidak terbuka: $($t -join ' | ')" }
  Write-Host "OK: hasil cetak $n terbuka '$t'"
  Stop-App
}
$p = Start-Process $helper -ArgumentList '--printer-off' -PassThru
if (-not $p.WaitForExit(120000) -or $p.ExitCode) { Fail 'printer gagal dicopot' }
if (Get-Printer -Name PinaPDF -ErrorAction SilentlyContinue) { Fail 'printer masih ada' }
if (Get-Process PinaPDF-Printer -ErrorAction SilentlyContinue) { Fail 'penjaga printer masih berjalan' }
Write-Host 'OK: printer dicopot'
# Dipasang lagi, supaya uninstall di akhir ikut membersihkannya
Start-Process $helper -ArgumentList '--printer-on', "`"$app\PinaPDF.exe`"" -PassThru | ForEach-Object { $_.WaitForExit(120000) | Out-Null }
if (-not (Get-Printer -Name PinaPDF -ErrorAction SilentlyContinue)) { Fail 'printer tidak terpasang lagi' }

# Bahasa Indonesia yang pernah dipilih tetap dipakai setelah pasang ulang
Set-ItemProperty 'HKCU:\Software\PinaPDF' Language id
Start-Process $setup -ArgumentList '/S' -Wait
Stop-App
if ((Get-Item -LiteralPath $key).GetValue('') -ne 'Combine dengan PinaPDF') { Fail 'menu tidak ikut bahasa Indonesia' }
$folder.ParseName('foto 3.jpg').InvokeVerbEx('PinaPDF.Combine')
Wait-Title 'Gabung 1 file - PinaPDF'
Stop-App

node test/update.test.mjs $app
if ($LASTEXITCODE) { Fail 'update' }
if ((Get-ItemProperty 'HKCU:\Software\PinaPDF').Language -ne 'id') { Fail 'bahasa berubah setelah update' }
Write-Host 'OK: bahasa tetap setelah update'
Stop-App

$un = Get-ChildItem $app -Filter 'Uninstall*.exe'
Start-Process $un[0].FullName -ArgumentList '/S' -Wait
for ($i = 0; $i -lt 40 -and (Test-Path -LiteralPath $key); $i++) { Start-Sleep -Milliseconds 500 }
if ((Test-Path -LiteralPath $key) -or (Test-Path -LiteralPath $key.Replace('Combine', 'Compress'))) { Fail 'menu klik kanan tertinggal setelah uninstall' }
Write-Host 'OK: menu ikut terhapus saat uninstall'
for ($i = 0; $i -lt 40 -and (Get-Printer -Name PinaPDF -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 500 }
if (Get-Printer -Name PinaPDF -ErrorAction SilentlyContinue) { Fail 'printer tertinggal setelah uninstall' }
Write-Host 'OK: printer ikut terhapus saat uninstall'

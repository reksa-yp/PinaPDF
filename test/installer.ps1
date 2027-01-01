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

$setup = (Get-ChildItem dist\PinaPDF-Setup-*.exe)[0].FullName
Start-Process $setup -ArgumentList '/S' -Wait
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

$shell = New-Object -ComObject Shell.Application
$folder = $shell.NameSpace($dir)
$names = { param($n) @($folder.ParseName($n).Verbs() | ForEach-Object Name) }
if ((& $names 'foto 1.jpg') -notcontains 'Combine dengan PinaPDF') { Fail 'menu tidak muncul di JPG' }
if ((& $names 'catatan.txt') -notcontains 'Combine dengan PinaPDF') { Fail 'menu tidak muncul di TXT' }
if ((& $names 'lain.zip') -contains 'Combine dengan PinaPDF') { Fail 'menu muncul di ZIP' }
Write-Host 'OK: menu muncul hanya di jenis file yang didukung'

# 20 JPG + 1 TXT dipilih sekaligus, lalu klik menu
$items = $folder.Items(); $items.Filter(0x40, '*.jpg;*.txt')
Write-Host "Dipilih: $($items.Count) file"
$items.InvokeVerbEx('PinaPDF.Combine')
Wait-Title 'Gabung 21 file - PinaPDF'

# Saat aplikasi sudah terbuka, pilihan berikutnya ditambahkan ke daftar
$folder.ParseName('foto 3.jpg').InvokeVerbEx('PinaPDF.Combine')
Wait-Title 'Gabung 22 file - PinaPDF'
Stop-App

$un = Get-ChildItem $app -Filter 'Uninstall*.exe'
Start-Process $un[0].FullName -ArgumentList '/S' -Wait
for ($i = 0; $i -lt 40 -and (Test-Path -LiteralPath $key); $i++) { Start-Sleep -Milliseconds 500 }
if (Test-Path -LiteralPath $key) { Fail 'menu klik kanan tertinggal setelah uninstall' }
Write-Host 'OK: menu ikut terhapus saat uninstall'

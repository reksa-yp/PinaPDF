// Installer untuk Windows 7, 8, dan PC lama: Electron 22 (terakhir yang mendukung Windows 7), 32-bit supaya jalan di semua PC dan hemat memori.
const { build } = require('../package.json');
module.exports = {
  ...build, electronVersion: '22.3.27', directories: { ...build.directories, output: 'dist-win7' },
  extraFiles: [...build.extraFiles, { from: 'helper/PinaPDF-Combine.exe.config', to: 'PinaPDF-Combine.exe.config' }],
  win: { ...build.win, target: [{ target: 'nsis', arch: ['ia32'] }] },
  nsis: { ...build.nsis, artifactName: 'PinaPDF-Setup-Win7-${version}.${ext}', include: 'build/installer-win7.nsh' },
  publish: { ...build.publish, channel: 'win7' } // update diambil dari win7.yml, bukan latest.yml
};

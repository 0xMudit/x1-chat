// Only first-party application binaries in electron-builder's unsigned output.
const fs = require('node:fs')
const path = require('node:path')
const { NtExecutable, NtExecutableResource, Resource } = require('resedit')
const { version } = require('../package.json')

function stamp(file, version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/.exec(version)
  if (!match) throw Error('Invalid product version')
  const numeric = match.slice(1).map(n => Number(n || 0))
  if (numeric.some(n => n > 65535)) throw Error('Invalid Windows version')
  const exe = NtExecutable.from(fs.readFileSync(file))
  const resources = NtExecutableResource.from(exe)
  const versions = Resource.VersionInfo.fromEntries(resources.entries)
  if (versions.length > 1) throw Error('Ambiguous version resource')
  const info = versions[0] || Resource.VersionInfo.createEmpty()
  if (!versions.length) info.lang = 1033
  const languages = info.getAllLanguagesForStringValues()
  if (!languages.length) languages.push({ lang: 1033, codepage: 1200 })
  for (const locale of languages) {
    info.setFileVersion(...numeric, locale.lang)
    info.setProductVersion(...numeric, locale.lang)
    info.setStringValues(locale, {
      ProductName: 'X1 Chat', FileDescription: path.basename(file, '.exe'),
      ProductVersion: version, FileVersion: version, OriginalFilename: path.basename(file)
    })
  }
  info.outputToResourceEntries(resources.entries)
  resources.outputResource(exe)
  fs.writeFileSync(file, Buffer.from(exe.generate()))
}

if (require.main === module) {
  const root = path.resolve('dist-electron', version, 'update', 'win-unpacked')
  stamp(path.join(root, 'X1 Chat.exe'), version)
  for (const name of ['X1Loader.exe', 'YuriWindow.exe', 'YuriPractice.exe']) {
    stamp(path.join(root, 'resources', 'engine', name), version)
  }
}
module.exports = { stamp }

import { sign } from 'node:crypto'
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import core from '../desktop/release.cjs'
const { version } = JSON.parse(readFileSync('package.json'))
const base = join('dist-electron',version)
const dir = join(base,'update')
const out = join(base,'publish')
const release = JSON.parse(readFileSync(join(dir,'recipe.json')))
const name = 'X1-Chat-Setup-' + version + '.exe'
const setupPath = join(base,'setup',name)
const setup = { name, bytes:statSync(setupPath).size, sha256:await core.fileHash(setupPath) }
if (setup.bytes < 100000000 || setup.bytes > 650 * 1024 ** 2) throw Error('Expected a model-free Windows installer')
release.setup = setup
const files = [setup,release.update,release.patch]
for (const asset of files.slice(1)) {
  if (!await core.validFile(join(dir,asset.name),asset)) throw Error('Asset mismatch')
}
const privateKey = process.env.X1_BETA_SIGNING_KEY ||
  readFileSync(join(process.env.LOCALAPPDATA,'X1 Chat Release Keys','beta.pk8'))
const signature = sign(null,Buffer.from(JSON.stringify(release)),privateKey).toString('base64')
const envelope = { release, signature }
core.authenticate(envelope,version,readFileSync('desktop/update-public.pem'))
mkdirSync(out,{recursive:true})
for (const asset of files) copyFileSync(asset === setup ? setupPath : join(dir,asset.name), join(out,asset.name))
writeFileSync(join(out,core.manifestName), JSON.stringify(envelope))
writeFileSync(join(out,'SHA256SUMS.txt'),files.map(a => a.sha256+'  '+a.name+'\n').join(''))
console.log('Signed and verified', files)

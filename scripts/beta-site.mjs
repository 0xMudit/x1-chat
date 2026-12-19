import { readFileSync, writeFileSync } from 'node:fs'
import core from '../desktop/release.cjs'

const { version } = JSON.parse(readFileSync('package.json','utf8'))
const dir = 'dist-electron/' + version + '/publish/'
const envelope = JSON.parse(readFileSync(dir + core.manifestName,'utf8'))
const { setup, update } = core.authenticate(envelope,version,readFileSync('desktop/update-public.pem'))
for (const file of [setup,update]) {
  if (!await core.validFile(dir + file.name, file)) throw Error('Artifact verification failed')
}
writeFileSync('website/lib/beta.json',JSON.stringify({
  version, filename: setup.name, sha256: setup.sha256, bytes: setup.bytes, update,
},null,2) + '\n')

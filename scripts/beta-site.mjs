import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('package.json','utf8'))
const filename = 'X1-Chat-Setup-' + version + '.exe'
const installer = readFileSync('dist-electron/' + filename)
const sha256 = createHash('sha256').update(installer).digest('hex')
writeFileSync('website/lib/beta.json', JSON.stringify({
  version, filename, sha256, bytes: installer.length,
}, null, 2) + '\n')

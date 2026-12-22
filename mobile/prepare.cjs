const fs = require('node:fs')
const path = require('node:path')
fs.mkdirSync(path.join(__dirname, 'assets'), { recursive: true })
for (const [from, to] of [
  ['desktop/models.json', 'models.json'],
  ['build/icon.png', 'icon.png'],
]) {
  fs.copyFileSync(path.join(__dirname, '..', from), path.join(__dirname, 'assets', to))
}

const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// Keep release builds practical on low-memory machines.
if (require('node:os').totalmem() < 8 * 1024 ** 3) config.maxWorkers = 1
module.exports = config

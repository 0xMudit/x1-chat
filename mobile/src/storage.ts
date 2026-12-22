import { openDatabaseSync } from 'expo-sqlite'
import { initial, persistent, type Desk } from './chats'
const db = openDatabaseSync('x1-mobile.db')
db.execSync('CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, content TEXT NOT NULL)')
export function readDesk(): Desk {
  const row = db.getFirstSync<{ content: string }>('SELECT content FROM workspace WHERE id=1')
  return row ? { ...initial, ...JSON.parse(row.content) } : initial
}
export function writeDesk(value: Desk) {
  db.runSync(
    'INSERT OR REPLACE INTO workspace(id,content) VALUES(1,?)',
    JSON.stringify(persistent(value)),
  )
}

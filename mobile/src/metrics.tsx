import React, { useEffect, useState } from 'react'
import { Alert, AppState, Platform, Switch, Text, View } from 'react-native'
import { randomUUID } from 'expo-crypto'
import { openDatabaseSync } from 'expo-sqlite'
import { s, useColors } from './ui'
import models from '../assets/models.json'
import app from '../app.json'

// Keep optional storage failures out of the main chat startup path.
let usageDb: ReturnType<typeof openDatabaseSync> | undefined
function database() {
  if (!usageDb) {
    const opened = openDatabaseSync('optional-usage.db')
    opened.execSync('CREATE TABLE IF NOT EXISTS consent (id INTEGER PRIMARY KEY, content TEXT NOT NULL)')
    usageDb = opened
  }
  return usageDb
}
export const metrics = require('./analytics.cjs').createMetrics({
  platform: 'Android', version: app.expo.version, models: models.map(m => m.id), uuid: randomUUID,
  read: () => {
    const row = database().getFirstSync<{content:string}>('SELECT content FROM consent WHERE id=1')
    return row && JSON.parse(row.content)
  },
  write: (record:unknown) => {
    if (record) database().runSync('INSERT OR REPLACE INTO consent VALUES(1, ?)', JSON.stringify(record))
    else database().runSync('DELETE FROM consent WHERE id=1')
  },
})

export function useUsage() {
  useEffect(() => {
    if (Platform.OS !== 'android') return
    const foreground = (state:string) => { if (state === 'active') metrics.update('active') }
    metrics.ready(performance.now())
    foreground(AppState.currentState ?? '')
    const sub = AppState.addEventListener('change', foreground)
    const errors = (globalThis as any).ErrorUtils
    const original = errors?.getGlobalHandler?.()
    const report = (error:unknown, fatal?:boolean) => {
      try { if (fatal) metrics.update('crashed') } finally { original(error, fatal) }
    }
    if (original) errors.setGlobalHandler(report)
    return () => {
      sub.remove()
      if (errors?.getGlobalHandler?.() === report) errors.setGlobalHandler(original)
    }
  }, [])
}

export function UsageSettings() {
  const colors=useColors()
  const [enabled,set]=useState<boolean>(metrics.enabled())
  if (Platform.OS !== 'android') return null
  return <View style={[s.card,{backgroundColor:colors.panel,borderColor:colors.stroke}]}>
    <View style={s.spread}>
      <Text style={[s.label,{flex:1,color:colors.fg}]}>Share usage statistics</Text>
      <Switch accessibilityLabel="Share usage statistics" value={enabled} onValueChange={on=>{
        try {
          const saved=metrics.consent(on)
          set(saved)
          if(saved!==on) throw Error()
        } catch { Alert.alert('Check device storage', 'Could not save your choice. Please try again.') }
      }}/>
    </View>
    <Text style={{color:colors.fg,fontSize:13,lineHeight:19}}>Optional and off by default. Reports a random installation ID, platform, version, active days, model and Yuri use, startup time, crashes and updates to X1 Chat and Supabase. No chats, recordings, files or account details. A daily network hash limits abuse. Daily records expire after 90 days and inactive IDs after 365 days. Turning this off stops reports and removes the local ID.</Text>
  </View>
}

import { metrics } from './metrics'
import React, { useEffect, useState } from 'react'
import { Alert, AppState, NativeModules, Platform, Switch, Text, View } from 'react-native'
import { Action, Hint, s, useColors } from './ui'

type Info = { version: string; ready: string; checked: number; auto: boolean; install: boolean; allowed: boolean }
const api = NativeModules.X1Beta as { update(action: string): Promise<Info> } | undefined

export function useBetaUpdates() {
  const [info, setInfo] = useState<Info>()
  const [pending, setPending] = useState('')
  const [message, setMessage] = useState('')
  async function run(action: string) {
    if (!api) return
    setPending(action)
    setMessage('')
    try {
      const state = await api.update(action)
      setInfo(state)
      if (action === 'check' && !state.ready) setMessage('You’re up to date.')
    } catch {
      if (action === 'install' || action === 'check') metrics.update('failed')
      await api.update('status').then(setInfo).catch(() => {})
      setMessage(action === 'install' ? 'Could not start the update. Check available storage.' : 'Update check failed. Check your connection and try again.')
    } finally {
      setPending('')
    }
  }
  useEffect(() => {
    if (!api) return
    const refresh = () => {
      api.update('status').then(setInfo).catch(() => {})
      api.update('start').then(setInfo).catch(() => {})
    }
    refresh()
    const sub = AppState.addEventListener('change', state => { if (state === 'active') refresh() })
    return () => sub.remove()
  }, [])
  return { info, pending, message, run }
}

export function UpdateSettings({ updates, busy }: { updates: ReturnType<typeof useBetaUpdates>; busy: boolean }) {
  const c = useColors()
  const { info, pending, message, run } = updates
  if (!info) return null
  const toggle = (label: string, value: boolean, on: string, off: string) => (
    <View style={s.spread}>
      <Text style={[s.label, { flex: 1, color: c.fg }]}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} disabled={!!pending} onValueChange={v => run(v ? on : off)} />
    </View>
  )
  const needsAccess = !info.allowed && (info.ready || (info.auto && info.install))
  return (
    <View style={[s.card, { backgroundColor: c.panel, borderColor: c.stroke }]}>
      <Text style={[s.label, { color: c.fg }]}>Android beta · {info.version}</Text>
      {toggle('Download updates on unmetered networks', info.auto, 'on', 'off')}
      {info.auto && Number(Platform.Version) >= 31 && toggle('Install in the background', info.install, 'enable', 'disable')}
      <Hint>Only the app updates. Models and chats stay on this device. Android may ask you to confirm installation.</Hint>
      {!!info.ready && <Text style={[s.label, { color: c.positive }]}>Version {info.ready} ready to install</Text>}
      {!!needsAccess && <Hint>Allow X1 Chat to install updates in Android settings, then return here.</Hint>}
      {!!message && <Hint>{message}</Hint>}
      {!!info.checked && !message && <Hint>Last checked {new Date(info.checked).toLocaleString()}</Hint>}
      {needsAccess ? (
        <Action name="Allow app updates" run={() => run('permission')} disabled={!!pending} />
      ) : info.ready ? (
        <Action name="Install update" solid disabled={busy || !!pending} run={() => run('install')} />
      ) : (
        <Action name={pending ? 'Checking for updates…' : 'Check for updates'} disabled={!!pending}
          run={() => Alert.alert('Check for updates?', 'A newer APK will download using your current connection. Mobile data charges may apply.', [
            { text: 'Cancel', style: 'cancel' }, { text: 'Check now', onPress: () => run('check') },
          ])} />
      )}
    </View>
  )
}

import React, { useEffect, useState } from 'react'
import {
  Alert,
  AppState,
  Linking,
  NativeModules,
  PermissionsAndroid as P,
  Platform,
  Text,
  View,
} from 'react-native'
import { AudioLines, CheckCircle2, AppWindow, Settings2 } from 'lucide-react-native'
import { Action, Heading, Hint, Row, Field, s, useColors } from './ui'
import { missingPermissions } from './actions'

type DeviceApp = { id: string; name: string; allowed: boolean }
export const controls = NativeModules.X1Actions as
  | {
      status(): Promise<boolean>
      settings(): Promise<void>
      apps(): Promise<DeviceApp[]>
      allow(id: string, enabled: boolean): Promise<void>
      runSteps(plan: string, voice: boolean): Promise<string>
      cancel(): void
    }
  | undefined
const api = Number(Platform.Version)
function report(e: unknown) {
  Alert.alert('Yuri setup', e instanceof Error ? e.message : 'Please try again.')
}
export function Setup({ done }: { done: () => void }) {
  const c = useColors()
  const [mic, microphone] = useState(false)
  const [notice, notify] = useState(api < 33)
  const [access, connected] = useState(false)
  const [blocked, block] = useState(false)
  const [busy, setBusy] = useState(false)
  const [apps, list] = useState<DeviceApp[]>()
  const [filter, search] = useState('')
  async function refresh() {
    microphone(api >= 31 && (await P.check(P.PERMISSIONS.RECORD_AUDIO)))
    notify(api < 33 || (await P.check(P.PERMISSIONS.POST_NOTIFICATIONS)))
    connected(!!(await controls?.status()))
  }
  useEffect(() => {
    void refresh().catch(report)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh().catch(report)
    })
    return () => sub.remove()
  }, [])
  const missing = missingPermissions(api, mic, notice)
  async function request() {
    setBusy(true)
    try {
      const remaining = missingPermissions(
        api,
        await P.check(P.PERMISSIONS.RECORD_AUDIO),
        api < 33 || (await P.check(P.PERMISSIONS.POST_NOTIFICATIONS)),
      )
      if (remaining.length) {
        const result = await P.requestMultiple(remaining)
        block(Object.values(result).includes(P.RESULTS.NEVER_ASK_AGAIN))
      }
      await refresh()
    } finally {
      setBusy(false)
    }
  }
  async function change(app: DeviceApp) {
    if (!controls || busy) return
    setBusy(true)
    try {
      await controls.allow(app.id, !app.allowed)
      list((old) => old?.map((a) => (a.id === app.id ? { ...a, allowed: !app.allowed } : a)))
    } finally {
      setBusy(false)
    }
  }
  const card = [s.card, { backgroundColor: c.panel, borderColor: c.muted }]
  return (
    <>
      <View style={s.row}>
        <AudioLines size={30} color={c.brand} />
        <Text style={[s.title, { color: c.fg }]}>Make Yuri yours</Text>
      </View>
      <Hint>Everything here is optional. Change your choices anytime in Settings → Yuri setup.</Hint>
      <View style={card}>
        <Text style={[s.label, { color: c.fg }]}>Voice &amp; hands-free</Text>
        {api < 31 ? (
          <Hint>
            On-device voice needs Android 12 or newer. You can still type app routines in chat.
          </Hint>
        ) : (
          <>
            <Hint>
              Yuri uses the microphone during your session. The notification keeps Stop Yuri available
              while you use other apps. Android may ask separately for each permission.
            </Hint>
            <Text style={[s.small, { color: c.brand }]}>
              Microphone {mic ? 'on' : 'off'}
              {api >= 33 ? (notice ? '   ·   Notifications on' : '   ·   Notifications off') : ''}
            </Text>
            {!!missing.length && !blocked && (
              <Action
                solid
                disabled={busy}
                name="Allow voice permissions"
                run={() => void request().catch(report)}
              />
            )}
            {(blocked || !missing.length) && (
              <Action
                name="Review Android permissions"
                run={() => void Linking.openSettings().catch(report)}
              />
            )}
          </>
        )}
      </View>
      {controls && (
        <View style={card}>
          <Text style={[s.label, { color: c.fg }]}>App controls · {access ? 'Connected' : 'Off'}</Text>
          <Hint>
            Android Accessibility gives Yuri broad access to visible screens. On your command, Yuri reads
            controls in selected apps to tap, scroll, go back or fill an empty search box. Screen content
            stays on this phone. Yuri can also request timers and alarms. Searches and drafts go to the
            chosen app. You review messages and events before sending or saving.
          </Hint>
          <Action
            icon={Settings2}
            name={access ? 'Manage Accessibility' : 'Open Accessibility settings'}
            run={() => void controls.settings().catch(report)}
          />
          <Hint>
            Choose Yuri app controls in Android, then return here. Select only apps you trust. Keep
            financial and sensitive apps off.
          </Hint>
          <Action
            name={apps ? 'Hide apps' : 'Choose apps'}
            run={() => (apps ? list(undefined) : void controls.apps().then(list).catch(report))}
          />
        </View>
      )}
      {!apps && <Action solid name="Continue to chat" disabled={busy} run={done} />}
      {apps && (
        <>
          <Heading>Allowed apps · {apps.filter((a) => a.allowed).length}</Heading>
          <Field placeholder="Find an app" value={filter} onChangeText={search} />
          {apps
            .filter((a) => a.name.toLowerCase().includes(filter.trim().toLowerCase()))
            .map((a) => (
              <Row
                key={a.id}
                title={a.name}
                hint={(a.allowed ? 'Allowed' : 'Off') + ' · ' + a.id}
                icon={AppWindow}
                selected={a.allowed}
                tail={
                  a.allowed ? (
                    <CheckCircle2 color={c.brand} size={20} />
                  ) : (
                    <Text style={{ color: c.muted }}>Allow</Text>
                  )
                }
                run={() => void change(a).catch(report)}
              />
            ))}
          <Action solid name="Continue to chat" disabled={busy} run={done} />
        </>
      )}
      <Heading>Just ask Yuri</Heading>
      <Hint>
        Allow Clock and Files and say “Hey Yuri, focus with Files for ten minutes”. You can also search
        by app name or ask for your downloads. Keep your phone unlocked. Some apps require you to finish
        a search yourself.
      </Hint>
    </>
  )
}

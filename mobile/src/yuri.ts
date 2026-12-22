import { AppState, DeviceEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native'
import { useEffect, useRef, useState } from 'react'
import * as Speech from 'expo-speech'
import { spoken } from './commands'

type VoiceModule = {
  start(options: Record<string, unknown>): void
  stop(): void
  abort(): void
  supportsOnDeviceRecognition(): boolean
}
type SpeechRecognitionPackage = {
  ExpoSpeechRecognitionModule: VoiceModule
  useSpeechRecognitionEvent: (name: string, handler: (event: any) => void) => void
}
let recognition: SpeechRecognitionPackage | undefined
try {
  recognition = require('expo-speech-recognition') as SpeechRecognitionPackage
} catch {
  recognition = undefined
}
const Voice: VoiceModule = recognition?.ExpoSpeechRecognitionModule ?? {
  start() {
    throw Error('Speech recognition requires a development build (not available in Expo Go).')
  },
  stop() {},
  abort() {},
  supportsOnDeviceRecognition: () => false,
}
const useSpeechRecognitionEvent: SpeechRecognitionPackage['useSpeechRecognitionEvent'] =
  recognition?.useSpeechRecognitionEvent ?? (() => {})

export const phone = NativeModules.X1Yuri as {
  scheduleVoice(ticket: number, delay: number): void
  startVoice(): Promise<void>
  endVoice(): void
  launch(app: string, url: string): Promise<void>
  browse(url: string, plan: string): Promise<string | null>
  pdf(uri: string): Promise<string>
  verifyModel(uri: string, expected: string): Promise<boolean>
  rpc(
    url: string,
    body: string,
    session: string,
    token: string,
  ): Promise<{ session: string; type: string; body: string }>
}

export function useYuri(
  send: (query: string, addressed: boolean) => Promise<string | void>,
  dictate: (text: string) => void,
  error: (err: unknown) => void,
  wake: boolean,
  lang: string,
  voice?: string,
) {
  const [phase, set] = useState('')
  const [listening, listen] = useState(false)
  const active = useRef(false)
  const mode = useRef<'off' | 'starting' | 'manual' | 'listen' | 'wait' | 'speaking'>('off')
  const generation = useRef(0)
  const last = useRef(0)
  const ticket = useRef(0)
  const next = useRef(send)
  next.current = send
  const startRecognition = () => {
    Voice.start({ lang, requiresOnDeviceRecognition: true, continuous: false, interimResults: false })
  }
  function stop() {
    generation.current++
    ticket.current++
    const service = active.current || mode.current === 'starting'
    active.current = false
    mode.current = 'off'
    set('')
    listen(false)
    Voice.abort()
    void Speech.stop()
    if (service) phone.endVoice()
  }
  function fail(e: unknown) {
    stop()
    if (AppState.currentState === 'active') error(e)
  }
  function resume(delay = 550) {
    if (!active.current) return
    if (Date.now() - last.current > 180000) return stop()
    mode.current = 'wait'
    set(wake ? 'Say “Hey Yuri” before each request' : 'Ready for your next question')
    phone.scheduleVoice(++ticket.current, delay)
  }
  function onResume(id: number) {
    if (id !== ticket.current || !active.current || mode.current !== 'wait') return
    if (Date.now() - last.current > 180000) return stop()
    mode.current = 'listen'
    try {
      startRecognition()
    } catch (e) {
      fail(e)
    }
  }
  function answer(text: string, id: number) {
    if (id !== generation.current || !active.current) return
    mode.current = 'speaking'
    set('Speaking…')
    const done = () => {
      if (id === generation.current && mode.current === 'speaking') resume()
    }
    Speech.speak(text.slice(0, 3000), {
      language: lang,
      voice,
      onDone: done,
      onStopped: done,
      onError: done,
    })
  }
  useEffect(() => {
    const resumeSub = DeviceEventEmitter.addListener('YuriResume', onResume)
    const sub = DeviceEventEmitter.addListener('YuriService', (enabled: boolean) => {
      if (!enabled) {
        if (mode.current === 'starting') fail(Error('Enable Yuri voice notifications before starting.'))
        else if (active.current) stop()
        return
      }
      if (mode.current !== 'starting') {
        phone.endVoice()
        return
      }
      active.current = true
      last.current = Date.now()
      resume(200)
    })
    return () => {
      sub.remove()
      resumeSub.remove()
      stop()
    }
  }, [lang, wake, voice])
  useSpeechRecognitionEvent('start', () => {
    if (mode.current === 'off') {
      Voice.abort()
      return
    }
    listen(true)
    if (active.current) set(wake ? 'Listening for “Hey Yuri”…' : 'Listening…')
  })
  useSpeechRecognitionEvent('end', () => {
    listen(false)
    if (mode.current === 'listen') resume(1100)
    if (mode.current === 'manual') mode.current = 'off'
  })
  useSpeechRecognitionEvent('error', (event) => {
    listen(false)
    if (mode.current === 'off' || event.error === 'aborted') return
    if (active.current && ['no-speech', 'speech-timeout', 'no-match'].includes(event.error)) {
      if (mode.current === 'listen') resume(1100)
      return
    }
    fail(Error(event.message))
  })
  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript.trim()
    if (!event.isFinal || !text) return
    if (mode.current === 'manual') {
      dictate(text)
      return
    }
    if (mode.current !== 'listen' || !active.current) return
    const parsed = spoken(text, wake)
    if (parsed.stop) {
      stop()
      return
    }
    if (!parsed.query) {
      resume()
      return
    }
    mode.current = 'wait'
    set('Thinking…')
    last.current = Date.now()
    const id = generation.current
    void next
      .current(parsed.query, !!spoken(text, true).query)
      .then((output) => {
        if (id !== generation.current) return
        if (output) answer(output, id)
        else stop()
      })
      .catch((e) => {
        if (id === generation.current) fail(e)
      })
  })
  async function start(handsFree = false) {
    if (!recognition) throw Error('Voice input requires a development build (not available in Expo Go).')
    if (handsFree && !phone)
      throw Error('Hands-free mode requires a development build (not available in Expo Go).')
    if (listening || mode.current === 'manual') {
      Voice.stop()
      return
    }
    if (mode.current !== 'off') return
    if (Number(Platform.Version) < 31 || !Voice.supportsOnDeviceRecognition())
      throw Error(
        'On-device speech is unavailable. Install an offline recognition service on Android 12 or newer.',
      )
    const id = ++generation.current
    if (!(await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)))
      throw Error('Allow microphone access in Settings → Yuri setup.')
    if (
      handsFree &&
      Number(Platform.Version) >= 33 &&
      !(await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS))
    )
      throw Error('Allow notifications in Settings → Yuri setup to keep Stop Yuri available.')
    await Speech.stop()
    if (id !== generation.current) return
    if (handsFree) {
      mode.current = 'starting'
      set('Starting…')
      try {
        await phone.startVoice()
      } catch (e) {
        fail(e)
      }
    } else {
      mode.current = 'manual'
      try {
        startRecognition()
      } catch (e) {
        fail(e)
      }
    }
  }
  return { phase, listening, start, stop, active }
}

import { AppState } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import * as Browser from 'expo-web-browser'
import { createClient, processLock } from '@supabase/supabase-js'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const redirect = 'com.x1chat.mobile://auth/callback'
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }

// SecureStore has small per-item limits on some OS versions. Commit the new
// generation only when every chunk has been written.
async function clear(name: string, marker: string | null) {
  if (!marker) return
  const [generation, count] = marker.split('.')
  for (let i = 0; i < Number(count); i++)
    await SecureStore.deleteItemAsync(name + '.' + generation + '.' + i, options)
}
const storage = {
  async getItem(name: string) {
    const marker = await SecureStore.getItemAsync(name, options)
    if (!marker) return null
    const [generation, count] = marker.split('.')
    let text = ''
    for (let i = 0; i < Number(count); i++) {
      const part = await SecureStore.getItemAsync(name + '.' + generation + '.' + i, options)
      if (part === null) return null
      text += part
    }
    return decodeURIComponent(text)
  },
  async setItem(name: string, value: string) {
    const old = await SecureStore.getItemAsync(name, options)
    const generation = Date.now().toString(36)
    const chunks = encodeURIComponent(value).match(/.{1,1700}/g) || []
    for (let i = 0; i < chunks.length; i++)
      await SecureStore.setItemAsync(name + '.' + generation + '.' + i, chunks[i], options)
    await SecureStore.setItemAsync(name, generation + '.' + chunks.length, options)
    await clear(name, old)
  },
  async removeItem(name: string) {
    const old = await SecureStore.getItemAsync(name, options)
    await SecureStore.deleteItemAsync(name, options)
    await clear(name, old)
  },
}
export const auth =
  process.env.EXPO_PUBLIC_GOOGLE_SIGN_IN === 'true' && url && key?.startsWith('sb_publishable_')
    ? createClient(url, key, {
        auth: {
          storage,
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          lock: processLock,
        },
      }).auth
    : null

if (auth)
  AppState.addEventListener('change', (state) => {
    if (state === 'active') auth.startAutoRefresh()
    else auth.stopAutoRefresh()
  })

export async function signIn() {
  if (!auth || !key || !url) throw Error('Google sign-in is unavailable in this build.')
  const responseSettings = await fetch(url + '/auth/v1/settings', { headers: { apikey: key } })
  if (!responseSettings.ok || !(await responseSettings.json()).external?.google)
    throw Error('Google sign-in is not enabled yet. You can continue using local chat.')
  const { data, error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: redirect, skipBrowserRedirect: true },
  })
  if (error || !data.url) throw Error('Cannot open Google sign-in.')
  const result = await Browser.openAuthSessionAsync(data.url, redirect)
  if (result.type !== 'success') return
  const response = new URL(result.url)
  const code = response.searchParams.get('code')
  if (
    response.protocol !== 'com.x1chat.mobile:' ||
    response.host !== 'auth' ||
    response.pathname !== '/callback' ||
    !code
  )
    throw Error('Google sign-in was not completed.')
  const exchange = await auth.exchangeCodeForSession(code)
  if (exchange.error) throw Error('Could not verify this login. Please try again.')
}

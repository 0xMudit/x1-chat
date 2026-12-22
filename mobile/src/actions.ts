export type AppStep = {
  kind:
    | 'open'
    | 'tap'
    | 'type'
    | 'down'
    | 'up'
    | 'back'
    | 'timer'
    | 'alarm'
    | 'email'
    | 'event'
    | 'sms'
    | 'lookup'
    | 'directions'
    | 'searchApp'
    | 'downloads'
  value?: string
  app?: string
}
type Saved = { name: string; prompt: string; yuri?: boolean }
const terminal = new Set(['timer', 'alarm', 'email', 'sms', 'event'])
const numbers =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' ',
  )
function numberOf(s: string) {
  if (/^\d{1,5}$/.test(s)) return Number(s)
  return numbers.indexOf(s.toLowerCase())
}
function clockTask(part: string): AppStep | null {
  const timer = part.match(
    /^(?:set|start)(?: a)? (?:timer for )?(\w+)[ -](seconds?|minutes?|hours?|secs?|mins?|hrs?)( timer)?$/i,
  )
  if (timer && (timer[3] || /timer for /i.test(part))) {
    const seconds =
      (/^(?:an?|one)$/i.test(timer[1]) ? 1 : numberOf(timer[1])) *
      (/^h/i.test(timer[2]) ? 3600 : /^m/i.test(timer[2]) ? 60 : 1)
    if (seconds >= 1 && seconds <= 86400) return { kind: 'timer', app: 'Clock', value: String(seconds) }
  }
  const alarm = part.match(
    /^(?:set (?:an )?alarm (?:at|for)|wake me (?:up )?at) (\w{1,8})(?::(\d{2}))?\s*([ap])\.?m\.?$/i,
  )
  if (alarm) {
    const h = numberOf(alarm[1]),
      m = Number(alarm[2] || 0)
    if (h > 0 && h <= 12 && m < 60)
      return {
        kind: 'alarm',
        app: 'Clock',
        value: String(((h % 12) + (alarm[3].toLowerCase() === 'p' ? 12 : 0)) * 60 + m),
      }
  }
  return null
}
const destinations: Record<string, string> = {
  chrome: 'Chrome',
  firefox: 'Firefox',
  brave: 'Brave',
  youtube: 'YouTube',
  maps: 'Maps',
  'google maps': 'Maps',
}
function goal(part: string): AppStep[] | null {
  const time = clockTask(part)
  if (time) return [time]
  const clock = part.match(
    /^(?:show(?: me)?|open|go to|start|resume|pause) (?:the |my )?(stopwatch|timer|alarms?)(?: in clock)?$/i,
  )
  if (clock) {
    const label = clock[1].toLowerCase().replace(/^alarms$/, 'alarm')
    const act = part.split(' ')[0].toLowerCase()
    const steps: AppStep[] = [
      { kind: 'open', value: 'Clock' },
      { kind: 'tap', value: label },
    ]
    if (['start', 'resume', 'pause'].includes(act)) {
      if (label !== 'stopwatch') return null
      steps.push({ kind: 'tap', value: act })
    }
    return steps
  }
  const tab = part.match(
    /^(?:open|show(?: me)?|go to) (?:the |my )?(downloads|recent|albums|favorites|library|photos|history|bookmarks|playlists|calendar|today|week|month|music)(?: tab)? (?:in|on) ([\p{L}\p{N} +'-]{1,48})$/iu,
  )
  if (tab)
    return [
      { kind: 'open', value: tab[2] },
      { kind: 'tap', value: tab[1] },
    ]
  const direction = part.match(
    /^(?:get |show (?:me )?)?directions to (.{1,160}) (?:in|on|using) (?:google )?maps$/i,
  )
  if (direction) return [{ kind: 'directions', app: 'Maps', value: direction[1] }]
  const lookup = part.match(
    /^(?:search|find|look up)(?: for)? (.{1,160}?) (?:in|on|using|with) (chrome|brave|firefox|youtube|(?:google )?maps|files)$/i,
  )
  const reverse = part.match(
    /^search (chrome|brave|firefox|youtube|(?:google )?maps|files) for (.{1,160})$/i,
  )
  if (lookup || reverse) {
    const app = (lookup?.[2] ?? reverse![1]).toLowerCase()
    const value = lookup?.[1] ?? reverse![2]
    if (app === 'files')
      return value.length <= 120
        ? [
            { kind: 'open', value: 'Files' },
            { kind: 'tap', value: 'Search' },
            { kind: 'type', value },
          ]
        : null
    return [{ kind: 'lookup', app: destinations[app], value }]
  }
  const draft = part.match(
    /^(?:draft|compose|prepare) (?:an? )?(email|text|message|sms|event)(?: in ([\p{L}\p{N} +'-]{1,45}?))? (?:saying|called|titled|with text) (.{1,240})$/iu,
  )
  if (draft) {
    const kind = draft[1].toLowerCase()
    const [op, app] =
      kind === 'event'
        ? (['event', 'Calendar'] as const)
        : kind === 'email'
          ? (['email', 'Gmail'] as const)
          : (['sms', 'Messages'] as const)
    return [{ kind: op, app: draft[2] || app, value: draft[3] }]
  }
  return null
}
export function describe(step: AppStep) {
  const n = Number(step.value)
  switch (step.kind) {
    case 'timer':
      return (
        'Start a timer in Clock · ' +
        (n % 3600 === 0 ? n / 3600 + ' h' : n % 60 === 0 ? n / 60 + ' min' : n + ' sec')
      )
    case 'alarm':
      return (
        'Set alarm in Clock · ' +
        String(Math.floor(n / 60)).padStart(2, '0') +
        ':' +
        String(n % 60).padStart(2, '0')
      )
    case 'directions':
      return 'Directions in Maps · ' + step.value
    case 'lookup':
    case 'searchApp':
      return 'Search ' + step.app + ' · ' + step.value
    case 'downloads':
      return 'Show downloads in ' + step.app
    case 'email':
    case 'sms':
    case 'event':
      return 'Draft in ' + step.app + ' · ' + step.value
    case 'up':
    case 'down':
      return 'Scroll ' + step.kind
    case 'back':
      return 'Go back'
    default:
      return step.kind[0].toUpperCase() + step.kind.slice(1) + ' ' + step.value
  }
}
export function startsApp(steps: AppStep[]) {
  return steps[0]?.kind === 'open' || !!steps[0]?.app
}
export function preview(steps: AppStep[]) {
  return steps.map((s, i) => String(i + 1) + '. ' + describe(s)).join('\n')
}
// Only direct requests and explicitly enabled, user-authored shortcuts enter here.
export function routine(input: string, saved: Saved[] = []): AppStep[] | null {
  const text = input
    .trim()
    .replace(/^(?:(?:hey )?yuri[,.! ]+|please |(?:can|could|would) you )+/i, '')
    .replace(/[.!?]+$/, '')
  if (/[\r\n]/.test(text) || text.length > 1000) return null
  const named = text.match(/^run (.{1,75})$/i)
  if (named) {
    const requested = named[1].toLowerCase()
    const matches = saved.filter(
      (w) =>
        w.yuri &&
        [requested, requested.replace(/^(?:my )?(?:routine )?/, '')].includes(
          w.name.trim().toLowerCase(),
        ),
    )
    if (matches.length !== 1) return null
    const result = routine(matches[0].prompt)
    return result && startsApp(result) ? result : null
  }
  const parts = text.split(
    /,?\s+(?:and then|then|and(?=\s+(?:open|show|tap|press|click|switch|launch|go|scroll|type|set|start|resume|pause|draft|compose|prepare|search|find|look|back|directions|get|wake|pay|send|delete|buy|call|run)\b))\s+/i,
  )
  const steps: AppStep[] = []
  for (const part of parts) {
    if (steps.length && terminal.has(steps[steps.length - 1].kind)) return null
    const task = goal(part)
    const open = part.match(/^(?:open|launch|switch to) (?:the )?([\p{L}\p{N} &'+-]{1,60})$/iu)
    const tap = part.match(/^(?:tap|press|click)(?: on)? (.{1,36})$/i)
    const type = part.match(/^type (.{1,120})$/i)
    if (task) steps.push(...task)
    else if (open && !/\bthen\b/i.test(open[1])) steps.push({ kind: 'open', value: open[1].trim() })
    else if (tap) steps.push({ kind: 'tap', value: tap[1].trim() })
    else if (type) steps.push({ kind: 'type', value: type[1].trim() })
    else if (/^scroll (up|down)$/i.test(part))
      steps.push({ kind: part.toLowerCase().endsWith('up') ? 'up' : 'down' })
    else if (/^(?:go )?back$/i.test(part)) steps.push({ kind: 'back' })
    else return null
    if (steps.length > 8) return null
  }
  return steps
}
export function missingPermissions(api: number, microphone: boolean, notifications: boolean) {
  const needed: ('android.permission.RECORD_AUDIO' | 'android.permission.POST_NOTIFICATIONS')[] = []
  if (api >= 31 && !microphone) needed.push('android.permission.RECORD_AUDIO')
  if (api >= 33 && !notifications) needed.push('android.permission.POST_NOTIFICATIONS')
  return needed
}

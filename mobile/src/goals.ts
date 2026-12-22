import type { AppStep } from './actions'

export type DeviceApp = { name: string; id: string; allowed: boolean }
type Option = { app: string; steps: AppStep[] }
export type Decision = { steps: AppStep[] } | { choices: Option[] } | { problem: string }
export type PendingChoice = { options: Option[]; until: number }
export const validTarget = (a: DeviceApp) => a.allowed && a.name.trim().length > 0
const browsers = ['com.android.chrome', 'com.brave.browser', 'org.mozilla.firefox']
const youtube = 'com.google.android.youtube'
const maps = 'com.google.android.apps.maps'
const files = [
  'com.android.documentsui',
  'com.google.android.documentsui',
  'com.android.providers.downloads.ui',
]
const clocks = [
  'com.google.android.deskclock',
  'com.android.deskclock',
  'com.sec.android.app.clockpackage',
]
const sectionNames =
  'downloads|recents?|favorites|favourites|albums|library|playlists|photos|music|history|bookmarks|stopwatch|timer|alarms?|tabs|videos|calendar|podcasts|collections'
const sections = new RegExp('^(?:my |the )?(' + sectionNames + ')(?: tab)?$', 'i')
const aliases: Record<string, string[]> = {
  browser: browsers,
  'web browser': browsers,
  internet: browsers,
  web: browsers,
  'google maps': [maps],
  maps: [maps],
  'google chrome': [browsers[0]],
  youtube: [youtube],
  files: files,
  'file manager': files,
  'my files': files,
  clock: clocks,
  gallery: ['com.android.gallery3d', 'com.google.android.apps.photos', 'com.sec.android.gallery3d'],
  email: ['com.google.android.gm', 'com.microsoft.office.outlook'],
  messages: [
    'com.google.android.apps.messaging',
    'com.android.messaging',
    'com.samsung.android.messaging',
  ],
}
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
function resolve(name: string, apps: DeviceApp[]) {
  const key = normalize(name.replace(/^(?:the )?(.+?) app$/i, '$1'))
  const exact = apps.filter((a) => normalize(a.name) === key)
  const ids = Object.prototype.hasOwnProperty.call(aliases, key) ? aliases[key] : []
  const known = apps.filter((a) => ids.includes(a.id))
  if (known.length) return known
  if (exact.length) return exact
  if (ids.length) return []
  // A spoken prefix such as "Brave" may match "Brave Browser". Never
  // pick one of several possible packages without a further choice.
  return key.length >= 4 ? apps.filter((a) => normalize(a.name).startsWith(key + ' ')) : []
}
function clean(input: string) {
  return input
    .trim()
    .replace(
      /^(?:(?:hey )?yuri[,.! ]+|please |(?:can|could|would) you (?:please )?|i (?:want|need|would like) (?:you )?to |help me )+/i,
      '',
    )
    .replace(/[.!?]+$/, '')
    .trim()
    .replace(/^i(?:'m| am) looking for /i, 'find ')
    .replace(/^i (?:need|want) a (.+ session\b.*)$/i, 'start a $1')
    .replace(/^get me /i, 'find ')
}
export function isGoal(input: string) {
  if (input.length > 750 || /[\r\n]/.test(input)) return false
  return /^(?:open|launch|bring up|pull up|show|switch|take me|go to|find|search|look (?:for|up)|locate|watch|study|research|learn|focus|work|read|practice|listen to|play|resume|pause|start|draft|prepare|compose|set|wake me|time my|navigate|directions|get directions|compare|check|use|run)\b/i.test(
    clean(input),
  )
}
export function choiceAnswer(
  input: string,
  pending: PendingChoice | undefined,
  now: number,
): AppStep[] | null {
  if (!pending || now > pending.until) return null
  const key = normalize(clean(input).replace(/^(?:use|choose|in|on) /i, ''))
  const matches = pending.options.filter((o) => normalize(o.app) === key)
  return matches.length === 1 ? matches[0].steps : null
}
function open(app: DeviceApp): AppStep {
  return { kind: 'open', value: app.name }
}
function search(app: DeviceApp, value: string): AppStep {
  return {
    kind: [...browsers, maps, youtube].includes(app.id) ? 'lookup' : 'searchApp',
    app: app.name,
    value,
  }
}
function navigate(app: DeviceApp, value: string): AppStep[] {
  const section = value
    .toLowerCase()
    .replace(/^alarms$/, 'alarm')
    .replace(/^recents$/, 'recent')
  if (section === 'downloads' && files.includes(app.id)) return [{ kind: 'downloads', app: app.name }]
  return [open(app), { kind: 'tap', value: section }]
}
function duration(text: string) {
  const m = text
    .replace(/-/g, ' ')
    .match(/^(\d{1,4}|[a-z]+(?: [a-z]+)?) (hours?|minutes?|mins?|seconds?|secs?)$/i)
  if (!m) return 0
  const units =
    'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
      ' ',
    )
  const [prefix, tail] = m[1].toLowerCase().split(' ')
  const tens = [
    '',
    '',
    'twenty',
    'thirty',
    'forty',
    'fifty',
    'sixty',
    'seventy',
    'eighty',
    'ninety',
  ].indexOf(prefix)
  const n =
    Number(m[1]) ||
    (tens >= 2 && (!tail || (units.indexOf(tail) > 0 && units.indexOf(tail) < 10))
      ? tens * 10 + (tail ? units.indexOf(tail) : 0)
      : !tail
        ? units.indexOf(prefix)
        : 0)
  const seconds = n * (/^h/i.test(m[2]) ? 3600 : /^m/i.test(m[2]) ? 60 : 1)
  return seconds > 0 && seconds <= 86400 ? seconds : 0
}
const invalid = {
  problem:
    "I couldn't resolve the entire task. Name the apps and tell me what to find, open, or time. Nothing ran.",
}
const disabled = { problem: 'Choose the requested app under Yuri setup → Choose apps. Nothing ran.' }
function choose(apps: DeviceApp[], build: (a: DeviceApp) => AppStep[]): Decision {
  if (!apps.length) return disabled
  if (new Set(apps.map((a) => normalize(a.name))).size !== apps.length)
    return { problem: 'Two allowed apps have the same name. Keep only one enabled in Yuri setup.' }
  if (apps.length === 1) return { steps: build(apps[0]) }
  if (apps.length > 4) return { problem: 'Please name one specific app for this request.' }
  return { choices: apps.map((a) => ({ app: a.name, steps: build(a) })) }
}

// Compile a single explicit request against the current on-device allowlist.
// No saved workflows, UI text, model replies, URLs or package names are used as instructions.
export function planGoal(input: string, device: DeviceApp[], explicit = false): Decision | null {
  if (!isGoal(input)) return null
  const text = clean(input)
  const apps = device.filter(validTarget)
  const by = (name: string) => resolve(name, apps)
  const one = (name: string, build: (a: DeviceApp) => AppStep[]) => choose(by(name), build)
  if (
    /\b(?:and |then |also |, )(?:send|post|delete|pay|buy|purchase|install|submit|transfer|grant|log in|sign in|share)\b/i.test(
      text,
    )
  )
    return invalid
  const clauses = text.split(
    /,?\s+(?:(?:and )?then|and(?= (?:show|open|launch|switch|find|check|focus|start|set|draft|prepare|navigate|watch|study|play|pause|resume)\b))\s+/i,
  )
  if (clauses.length > 1) {
    if (clauses.length > 8) return invalid
    if (
      clauses.length === 2 &&
      /^(?:open|launch) .+$/i.test(clauses[0]) &&
      /^(?:search|find) /i.test(clauses[1]) &&
      !/ (?:in|on|using|with) /i.test(clauses[1])
    )
      return planGoal(clauses.join(' to '), device, explicit)
    // Preserve X1's web and literal step commands for the existing parser.
    if (
      clauses.some((c) =>
        /^(?:tap|press|click|scroll|type|back|go back|take notes|save notes|extract)\b/i.test(c),
      )
    )
      return null
    const parts = clauses.map((c) => planGoal(c, device, true))
    if (parts.every((p) => !p)) return null
    const steps: AppStep[] = []
    for (const part of parts) {
      if (!part) return null
      if ('problem' in part) return part
      if ('choices' in part)
        return { problem: 'Name a specific app for each part of this request. Nothing ran.' }
      if (steps.some((s) => ['timer', 'alarm', 'email', 'sms', 'event'].includes(s.kind))) return invalid
      steps.push(...part.steps)
    }
    return steps.length <= 8 ? { steps } : invalid
  }
  const timerMatch = text.match(/^(?:set|start) (?:a )?(?:timer for (.+)|(.+) timer)$/i)
  if (timerMatch) {
    const seconds = duration(timerMatch[1] || timerMatch[2])
    if (!seconds) return null
    return one('clock', (a) => [{ kind: 'timer', app: a.name, value: String(seconds) }])
  }
  const study = text.match(
    /^(?:study|research|learn(?: about)?|practice|read about) (?!(?:in|on|using|with) )(.{1,120}?) for (.{1,26}?)(?: (?:in|on|with|using) (.{1,48}))?$/i,
  )
  const focus = text.match(
    /^(?:focus|work|study|practice|read)(?: (?:in|on|with|using) (.{1,48}?))? for (.{1,26}?)(?: (?:in|on|with|using) (.{1,48}))?$/i,
  )
  const session = text.match(
    /^(?:start|set up) (?:a )?(.{1,26}?) (?:work|study|focus|reading|practice) session(?: (?:in|with|using) (.{1,48}))?$/i,
  )
  if (study || focus || session) {
    const source = study?.[1].match(/^(.+?) (?:in|on|using|with) (.{1,48})$/i)
    const topic = source?.[1] || study?.[1]
    const period = study?.[2] || focus?.[2] || session?.[1] || ''
    const seconds = duration(period)
    if (!seconds) return { problem: 'Give a duration such as 20 minutes or 1 hour. Nothing ran.' }
    const clocksHere = by('clock')
    if (clocksHere.length !== 1)
      return { problem: 'Choose one Clock app in Yuri setup for timed tasks.' }
    const timer: AppStep = { kind: 'timer', app: clocksHere[0].name, value: String(seconds) }
    if ((source && study?.[3]) || (focus?.[1] && focus?.[3])) return invalid
    const name = source?.[2] || study?.[3] || focus?.[1] || focus?.[3] || session?.[2]
    if (!topic && !name) return { steps: [timer] }
    return choose(name ? by(name) : apps.filter((a) => [...browsers, youtube].includes(a.id)), (a) => [
      topic ? search(a, topic) : open(a),
      timer,
    ])
  }
  const track = text.match(
    /^(?:time my|start timing(?: my)?) (?:run|workout|practice|study session|walk|lap)(?: (?:with|in) (.+))?$/i,
  )
  if (track) {
    const watch = by('Clock')
    if (watch.length !== 1) return disabled
    const steps: AppStep[] = [
      open(watch[0]),
      { kind: 'tap', value: 'stopwatch' },
      { kind: 'tap', value: 'start' },
    ]
    return track[1] ? one(track[1], (a) => [...steps, open(a)]) : { steps }
  }
  const route = text.match(
    /^(?:take me|navigate|get directions|directions|show me directions) to (.{1,120}?)(?: (?:on|in|using) (?:Google )?Maps)?$/i,
  )
  if (
    route &&
    !sections.test(route[1]) &&
    !by(route[1]).length &&
    !/ (?:on|in) /i.test(route[1]) &&
    !/[/:]/.test(route[1])
  ) {
    if (!by('Maps').length && !explicit) return null
    return one('Maps', (a) => [{ kind: 'directions', app: a.name, value: route[1] }])
  }
  const media = text.match(
    /^(pause|resume|play)(?: (?:my |the )?(?:video|music|audio|podcast|song|playback))? (?:in|on|using) (.{1,48})$/i,
  )
  if (media)
    return one(media[2], (a) => [
      open(a),
      { kind: 'tap', value: media[1].toLowerCase() === 'pause' ? 'pause' : 'play' },
    ])
  const multiple = text.match(
    /^(?:open|launch|bring up|pull up|check) (?:both )?(.+?) (?:and|followed by) (.+)$/i,
  )
  if (
    multiple &&
    !/^(?:search|find|look|show|tap|press|open|click|go |scroll|set|type|start)\b/i.test(multiple[2])
  ) {
    const left = by(multiple[1]),
      right = by(multiple[2])
    if (left.length === 1 && right.length === 1 && left[0].id !== right[0].id)
      return { steps: [open(left[0]), open(right[0])] }
    if (left.length || right.length) return invalid
  }
  const request = text.match(
    /^(?:open|launch|show(?: me)?|go to|take me to|bring up|pull up|switch to|check) (.+)$/i,
  )
  if (request && sections.test(request[1])) {
    const tab = request[1].match(sections)![1]
    if (/^downloads|recents?$/i.test(tab)) return one('Files', (a) => navigate(a, tab))
    if (/^(stopwatch|timer|alarms?)$/i.test(tab)) return one('Clock', (a) => navigate(a, tab))
    if (/^(bookmarks|tabs|history)$/i.test(tab)) return one('browser', (a) => navigate(a, tab))
    if (/^(albums|photos)$/i.test(tab) && by('gallery').length)
      return one('gallery', (a) => navigate(a, tab))
  }
  const direct = request ? by(request[1]) : []
  if (direct.length && (explicit || !/^(open|launch) /i.test(text)))
    return choose(direct, (a) => [open(a)])
  const video = text.match(
    /^(?:find|show me|look for|watch) (?:a |some )?(?:videos?|tutorials?) (?:on|about|for) (.{1,120})$/i,
  )
  if (video && !/ (?:in|on|using|with) /i.test(video[1]))
    return one('YouTube', (a) => [search(a, video[1])])
  const reverse =
    text.match(
      /^(?:open|use|launch) (.{1,48}?) (?:and then |and |then |to )?(?:search(?: for)?|look (?:for|up)|find|show(?: me)?|locate) (.{1,120})$/i,
    ) || text.match(/^(?:search|check) (.{1,48}?) for (.{1,120})$/i)
  const lookup = text.match(
    /^(?:find|locate|look (?:up|for)|show(?: me)?|pull up|search(?: for)?|compare|watch|listen to|play|get me) (.{1,120}) (?:on|in|across|using|with) (.{1,95})$/i,
  )
  const app = reverse?.[1] || lookup?.[2]
  const term = reverse?.[2] || lookup?.[1]
  if (
    app &&
    term &&
    !/\b(?:then|and (?:open|send|tap|pay|set|start|type|delete|buy|submit|click|search))\b/i.test(term)
  ) {
    const section = term.match(sections)?.[1]
    const targets = by(app)
    if (targets.length)
      return choose(targets, (a) => (section ? navigate(a, section) : [search(a, term)]))
    const pair = app.split(/\s+and\s+/i)
    if (pair.length === 2) {
      const left = by(pair[0]),
        right = by(pair[1])
      if (left.length === 1 && right.length === 1 && left[0].id !== right[0].id)
        return { steps: [search(left[0], term), search(right[0], term)] }
      if (left.length || right.length) return invalid
    }
    if (explicit || reverse || resolve(app, device).length) return disabled
  }
  const local = text.match(
    /^(?:find|locate|look for|show me) (?:my |the )?(?:files?|documents?|pdfs?|downloads?) (?:about |named |called |containing |matching |for )(.{1,120})$/i,
  )
  if (local) return one('Files', (a) => [search(a, local[1])])
  const near = text.match(/^(?:find|locate|show me) (?:nearby (.{1,95})|(.{1,95}) near me)$/i)
  if (near) return one('Maps', (a) => [search(a, (near[1] || near[2]) + ' near me')])
  const message = text.match(
    /^(?:draft|prepare|compose) (?:an? )?(text|message|sms|email) (?:saying|with text) (.{1,200})$/i,
  )
  if (message) {
    const email = message[1].toLowerCase() === 'email'
    return one(email ? 'email' : 'messages', (a) => [
      { kind: email ? 'email' : 'sms', app: a.name, value: message[2] },
    ])
  }
  if (explicit) {
    const general = text.match(/^(?:search(?: for)?|look up|research|find|learn about) (.{1,120})$/i)
    if (general && !/\b(?:in|on|using|then)\b/i.test(general[1]))
      return choose(
        apps.filter((a) => browsers.includes(a.id)),
        (a) => [search(a, general[1])],
      )
  }
  return null
}

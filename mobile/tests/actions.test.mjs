import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routine, missingPermissions, preview, startsApp } from '../src/actions.ts'
import { spoken } from '../src/commands.ts'

test('direct requests retain order across apps and voice', () => {
  const text = spoken(
    'Hey Yuri, please open Clock, then tap Timer and then open Calculator then press 7.',
    true,
  ).query
  assert.deepEqual(routine(text), [
    { kind: 'open', value: 'Clock' },
    { kind: 'tap', value: 'Timer' },
    { kind: 'open', value: 'Calculator' },
    { kind: 'tap', value: '7' },
  ])
  assert.deepEqual(routine('tap Search and type Oslo then scroll down then go back'), [
    { kind: 'tap', value: 'Search' },
    { kind: 'type', value: 'Oslo' },
    { kind: 'down' },
    { kind: 'back' },
  ])
  assert.equal(spoken('Open Clock then tap Timer', true).query, '')
  assert(spoken('stop listening', true).stop)
})
test('no partial execution of long, web, plugin, or mixed instructions', () => {
  for (const query of [
    '@notion open Clock',
    'open clock then pay someone',
    'open example.org then scroll down',
    'open Chrome and search for trees',
    'open Clock\nthen tap Timer',
    'open Clock' + ' then tap Alarm'.repeat(8),
    'what does tap mean?',
  ])
    assert.equal(routine(query), null, query)
  assert.equal(routine('open Clock' + ' then tap Alarm'.repeat(7)).length, 8)
})
test('only request missing permissions when supported', () => {
  const mic = 'android.permission.RECORD_AUDIO',
    notice = 'android.permission.POST_NOTIFICATIONS'
  assert.deepEqual(missingPermissions(30, false, false), [])
  assert.deepEqual(missingPermissions(31, false, false), [mic])
  assert.deepEqual(missingPermissions(33, false, false), [mic, notice])
  assert.deepEqual(missingPermissions(34, true, false), [notice])
  assert.deepEqual(missingPermissions(36, false, true), [mic])
  assert.deepEqual(missingPermissions(36, true, true), [])
})

test('one request expands into explicit steps across apps', () => {
  const s = routine('Could you open Files then show me the stopwatch?')
  assert.deepEqual(s, [
    { kind: 'open', value: 'Files' },
    { kind: 'open', value: 'Clock' },
    { kind: 'tap', value: 'stopwatch' },
  ])
  assert.equal(preview(s), '1. Open Files\n2. Open Clock\n3. Tap stopwatch')
  assert.deepEqual(routine('show my albums in Gallery'), [
    { kind: 'open', value: 'Gallery' },
    { kind: 'tap', value: 'albums' },
  ])
  assert.equal(routine('start the stopwatch').at(-1).value, 'start')
  assert.equal(startsApp(routine('go back')), false)
})
test('named routines require opt-in, unique name, and no recursion', () => {
  const w = { name: 'Study Mode', prompt: 'Open Files then show me the stopwatch', yuri: true }
  const say = 'Hey Yuri, run study mode'
  assert.deepEqual(routine(say, [w]), routine(w.prompt))
  for (const cases of [
    [],
    [w, w],
    [{ ...w, yuri: false }],
    [{ ...w, prompt: say }],
    [{ ...w, prompt: 'tap Start' }],
    [{ ...w, prompt: '@server do something' }],
  ])
    assert.equal(routine(say, cases), null)
})
test('clock intents have explicit times and bounded duration', () => {
  assert.equal(routine('Set a timer for ten minutes')[0].value, '600')
  assert.equal(routine('start a 25-minute timer')[0].value, '1500')
  assert.equal(routine('Set an alarm for 12:01 AM')[0].value, '1')
  assert.equal(routine('wake me up at 12 PM')[0].value, '720')
  assert.equal(routine('set alarm at 7:45 p.m.')[0].value, '1185')
  for (const input of [
    'Set alarm at 8',
    'set alarm for 25:05 pm',
    'set an alarm for 7:61 am',
    'start a zero minute timer',
    'set a timer for 26 hours',
    'start a 10 minute timer then open Files',
  ])
    assert.equal(routine(input), null, input)
})
test('direct lookups keep the requested destination and content', () => {
  for (const app of ['Chrome', 'Brave', 'Firefox', 'YouTube', 'Maps']) {
    const step = { kind: 'lookup', app, value: 'Art and music' }
    assert.deepEqual(routine('Search ' + app + ' for Art and music'), [step])
    assert.deepEqual(routine('Find Art and music in ' + app), [step])
  }
  assert.equal(routine('Get directions to Union Square in Maps')[0].kind, 'directions')
  assert.deepEqual(routine('search Files for red fox').at(-1), { kind: 'type', value: 'red fox' })
})
test('messages and calendar events only open editors and must come last', () => {
  assert.deepEqual(routine('draft a message in Messaging saying I am on my way'), [
    { kind: 'sms', app: 'Messaging', value: 'I am on my way' },
  ])
  assert.equal(routine('draft an email saying Good morning')[0].app, 'Gmail')
  assert.equal(routine('draft an event called Yoga')[0].app, 'Calendar')
  assert.equal(routine('draft a message saying Hello then tap Send'), null)
  assert.equal(routine('open Files then send my password'), null)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planGoal, choiceAnswer, isGoal } from '../src/goals.ts'
import { preview } from '../src/actions.ts'
const apps = [
  ['Files', 'com.android.documentsui'],
  ['Clock', 'com.android.deskclock'],
  ['Chrome', 'com.android.chrome'],
  ['Brave Browser', 'com.brave.browser'],
  ['YouTube', 'com.google.android.youtube'],
  ['Maps', 'com.google.android.apps.maps'],
  ['Messaging', 'com.android.messaging'],
  ['Notes Plus', 'demo.notes'],
  ['Podcast', 'demo.podcast'],
  ['Private', 'demo.hidden', false],
].map(([name, id, allowed = true]) => ({ name, id, allowed }))
const plan = (text, device = apps) => planGoal(text, device, true)
const steps = (text) => plan(text)?.steps
test('one sentence can request timed work with an allowed app', () => {
  const target = [
    { kind: 'open', value: 'Files' },
    { kind: 'timer', app: 'Clock', value: '600' },
  ]
  for (const text of [
    'Hey Yuri, focus with Files for ten minutes.',
    'Can you please study in Files for 10 minutes?',
    'I need a 10-minute focus session with Files',
    'Open Files then start a ten minute timer',
  ])
    assert.deepEqual(steps(text), target)
  assert.ok(plan('Focus for 0 minutes').problem)
  assert.ok(plan('Focus for 99 hours').problem)
  assert.ok(plan('Focus with Files for fifteen minutes', apps.slice(2)).problem)
})
test('study searches in requested app before timing', () => {
  for (const text of [
    'I want to study Mars on YouTube for twenty minutes',
    'study Mars for 20 minutes on YouTube',
  ])
    assert.deepEqual(steps(text), [
      { kind: 'lookup', app: 'YouTube', value: 'Mars' },
      { kind: 'timer', app: 'Clock', value: '1200' },
    ])
})
test('matches installed labels, aliases and searches outside built-in apps', () => {
  const expected = [{ kind: 'searchApp', app: 'Notes Plus', value: 'Trip' }]
  for (const text of [
    'Search Notes Plus for Trip',
    'Find Trip in Notes',
    "I'm looking for Trip in Notes Plus",
    'Open Notes then search for Trip',
  ])
    assert.deepEqual(steps(text), expected)
  assert.deepEqual(steps('Find my documents about solar'), [
    { kind: 'searchApp', app: 'Files', value: 'solar' },
  ])
  assert.match(preview(steps('Show my downloads')), /Show downloads in Files/)
  assert.match(preview(expected), /Notes Plus.*Trip/)
})
test('ambiguous app choices only accept an exact, fresh answer', () => {
  const options = plan('Search browser for trees').choices
  const pending = { options, until: 200 }
  assert.equal(options.length, 2)
  assert.deepEqual(choiceAnswer('use Brave Browser', pending, 150), [
    { kind: 'lookup', app: 'Brave Browser', value: 'trees' },
  ])
  for (const text of ['Brave', 'use another app', 'Chrome and buy'])
    assert.equal(choiceAnswer(text, pending, 150), null)
  assert.equal(choiceAnswer('Chrome', pending, 201), null)
  assert.ok(plan('Open Files', [apps[0], { ...apps[0], id: 'com.google.android.documentsui' }]).problem)
})
test('combines goals, preserves order, checks the whole request', () => {
  assert.deepEqual(
    steps('Open Files and Clock').map((s) => s.value),
    ['Files', 'Clock'],
  )
  assert.deepEqual(
    steps('Find Mars on Chrome and YouTube').map((s) => s.app),
    ['Chrome', 'YouTube'],
  )
  assert.deepEqual(
    steps('Show my downloads then find Mars on YouTube and start a 10 minute timer').map((s) => s.kind),
    ['downloads', 'lookup', 'timer'],
  )
  for (const text of [
    'Find Trip in Private',
    'Open Files and Private',
    'Open Files then find Trip in Private',
    'Open Files then delete everything',
    'Focus for 5 minutes then open Clock',
    'Find Mars in browser then open Clock',
    Array(9).fill('open Clock').join(' then '),
  ])
    assert.ok(plan(text)?.problem, text)
})
test('directions, media, file and draft tasks use the intended action', () => {
  assert.equal(steps('Find coffee near me')[0].app, 'Maps')
  assert.equal(steps('Find coffee in Kyoto on Maps')[0].value, 'coffee in Kyoto')
  assert.equal(steps('Focus for thirty six minutes')[0].value, '2160')
  assert.equal(steps('Take me to Kyoto')[0].kind, 'directions')
  assert.equal(steps('Find tutorials on knitting')[0].app, 'YouTube')
  assert.equal(steps('Pause music in Podcast')[1].value, 'pause')
  assert.deepEqual(steps('Draft a text saying See you soon'), [
    { kind: 'sms', app: 'Messaging', value: 'See you soon' },
  ])
  assert.equal(steps('Time my run')[2].value, 'start')
})
test('normal chat, plugins and manual commands still have their own path', () => {
  for (const text of [
    'Explain files to me',
    '@Notes open Files',
    'open Files\nopen Clock',
    'How do I search Notes?',
    'Open Clock then tap Stopwatch',
    'Open Chrome and search trees then take notes',
    'Send a message to Max',
    'Buy a jacket',
  ])
    assert.equal(plan(text), null, text)
  assert.equal(isGoal('Find ' + 'a'.repeat(900)), false)
  assert.equal(planGoal('Research planets', apps), null)
})

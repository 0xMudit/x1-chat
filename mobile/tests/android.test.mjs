import test from 'node:test'
import assert from 'node:assert/strict'
import { command, compareFiles, spoken, pageExcerpts } from '../src/commands.ts'
import { validTool, task } from '../src/chats.ts'

test('sourced excerpts keep negation, remove duplicates and retain matching passages', () => {
  const text = 'This domain is not a service.'
  const input = [
    'https://example.org/',
    '',
    'Navigation',
    text,
    text,
    'Other paragraph about an unrelated topic.',
  ].join('\n')
  assert.equal(pageExcerpts(input, 'DOMAIN'), 'Page excerpts\nhttps://example.org/\n\n• ' + text)
  assert(pageExcerpts('https://example.org/\n' + 'a'.repeat(1500) + text, 'domain').includes(text))
})

test('quick actions use explicit phrases and keep ordinary questions local', () => {
  assert.deepEqual(command('what time is it?'), { kind: 'clock', date: false })
  assert.deepEqual(command("what's the date today?"), { kind: 'clock', date: true })
  assert.deepEqual(command('directions to Red Fort'), { kind: 'maps', place: 'Red Fort' })
  assert.deepEqual(command('share text: Hi'), { kind: 'share', body: 'Hi' })
  assert.equal(command('how long does it take to get directions to Delhi?'), null)
})

test('speech gate ignores ambient requests, accepts wake words and stops without a wake word', () => {
  assert.equal(spoken('open calendar', true).query, '')
  assert.equal(spoken('Hey, Yuri, open calendar.', true).query, 'open calendar')
  assert.equal(spoken('Yuri stop listening!', true).stop, true)
  assert.equal(spoken('stop listening', true).stop, true)
  assert.equal(spoken('what time is it?', false).query, 'what time is it')
})
test('explicit browser beats the default, ordinary questions stay local', () => {
  assert.equal(command('How do I use Chrome?'), null)
  for (const b of ['brave', 'firefox', 'chrome']) {
    assert.deepEqual(command('Open ' + b + ' and search for a & b', 'default'), {
      kind: 'web',
      browser: b,
      url: 'https://www.google.com/search?q=a%20%26%20b',
      steps: [],
    })
    assert.equal(command('search for weather in ' + b).browser, b)
  }
})
test('multi-step browser notes use the X1 reader and preserve order', () => {
  assert.deepEqual(
    command(
      'open wikipedia.org then click English then find Science and scroll down then take notes',
      'chrome',
    ),
    {
      kind: 'web',
      url: 'https://wikipedia.org/',
      browser: 'x1',
      steps: [
        { action: 'link', text: 'English' },
        { action: 'find', text: 'Science' },
        { action: 'scroll' },
        { action: 'notes' },
      ],
    },
  )
  assert.equal(command('open google and search urbanization then take notes').steps[0].action, 'notes')
})
test('unsafe URLs and unsupported actions do not run', () => {
  for (const text of [
    'open http://example.org',
    'open https://user:bad@example.org',
    'visit 127.0.0.1',
    'go to app.local',
    'open amazon and buy a jacket',
    'open wikipedia.org then take notes then click sign in',
    'open docs.org then type my address',
  ]) {
    assert.equal(command(text).kind, 'blocked', text)
  }
})
test('app launch and note taking are deterministic and separate from external tools', () => {
  assert.deepEqual(command('Open Calculator'), { kind: 'app', name: 'Calculator' })
  assert.deepEqual(command('Take a note: open Chrome'), { kind: 'note', body: 'open Chrome' })
})
test('workspace shares a bounded excerpt of every document', () => {
  const prompt = compareFiles(
    Array.from({ length: 6 }, (_, i) => ({ name: 'file' + i, text: 'x'.repeat(7000) })),
  )
  assert(prompt.includes('file5'))
  assert.equal(prompt.split('[Excerpt]').length, 7)
  assert(prompt.length < 8000)
})
test('JSON plugin requests preserve named arguments and reject credentials in URLs', () => {
  const t = {
    endpoint: 'https://service.example/api',
    name: 'Read',
    argument: 'input',
    json: true,
    action: 'lookup',
  }
  assert(validTool(t))
  assert.equal(task('@Read {"limit":2}', [t]).query, '{"limit":2}')
  for (const endpoint of ['https://test.local', 'https://127.0.0.1', 'https://token@service.example'])
    assert(!validTool({ ...t, endpoint }))
})

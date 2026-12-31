import { expect, it } from 'vitest'
import { evidence, extract } from './documents'

it.each([
  ['little', [0xff, 0xfe, 0x41, 0x00, 0xea, 0x96]],
  ['big', [0xfe, 0xff, 0x00, 0x41, 0x96, 0xea]],
] as const)('reads %s-endian UTF-16 without the byte order mark', async (_, bytes) => {
  const file = new File([new Uint8Array(bytes)], 'notes.txt')
  expect((await extract(file)).pages).toEqual(['A雪'])
})

it('keeps UTF-8 as the default for unmarked text', async () => {
  const file = new File(['Café 雪'], 'notes.txt')
  expect((await extract(file)).pages).toEqual(['Café 雪'])
})

it('still rejects embedded nulls after decoding UTF-16', async () => {
  const file = new File([new Uint8Array([0xff, 0xfe, 0x41, 0, 0, 0])], 'notes.txt')
  await expect(extract(file)).rejects.toThrow(/text document/)
})

it.each(['records.jsonl', 'records.ndjson'])(
  'extracts %s lines as individual records across CRLF and trailing newlines',
  async (name) => {
    const file = new File(
      ['{"role":"user","text":"alpha"}\r\n{"role":"assistant","text":"cobalt"}\r\n'],
      name,
    )
    const source = await extract(file)
    expect(source.pages).toEqual([
      '{"role":"user","text":"alpha"}',
      '{"role":"assistant","text":"cobalt"}',
    ])
    expect(evidence(source, 'cobalt')).toMatch(/^\[p\. 2\] /)
  },
)

it('reports the first malformed physical line without exposing contents or parser errors', async () => {
  const secret = 'synthetic-private-token'
  const cases: [string, number][] = [
    [`{"id":1}\n${secret}\n{later_bad`, 2],
    [`\n{"id":1}\n\n${secret}\n{later_bad`, 4],
  ]
  for (const [body, line] of cases) {
    const error = await extract(new File([body], 'chat.jsonl')).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Error)
    const message = (error as Error).message
    expect(message).toMatch(new RegExp(`line ${line}\\b`))
    expect(message).not.toContain(secret)
    expect(message).not.toMatch(/SyntaxError|Unexpected|position/i)
  }
})

it('preserves empty handling, normal .json behavior, BOM decoding, and standard JSON Lines values', async () => {
  await expect(extract(new File([' \r\n\t\n'], 'empty.jsonl'))).rejects.toThrow(/No readable text/)

  const prettyJson = '{\n  "a": 1\n}'
  expect((await extract(new File([prettyJson], 'data.json'))).pages).toEqual([prettyJson])
  await expect(extract(new File([prettyJson], 'data.jsonl'))).rejects.toThrow(/line 1\b/)

  const bomFile = new File([new Uint8Array([0xef, 0xbb, 0xbf]), '"text"\n42\ntrue\nnull\n[1,2]\n'], 'VALUES.JSONL')
  expect((await extract(bomFile)).pages).toEqual(['"text"', '42', 'true', 'null', '[1,2]'])

  const oversized = new File(['{"a":1}\n'.repeat(100001)], 'large.jsonl')
  await expect(extract(oversized)).rejects.toThrow(/800,000 characters/)
})

it('allows 10,000 nonblank JSON Lines records with blank lines and rejects exceeding the limit cleanly', async () => {
  const boundary = new File(
    ['\n', '0\n'.repeat(5000), ' \t\r\n\n', '1\n'.repeat(5000), '\r\n\n'],
    'boundary.jsonl',
  )
  const extracted = await extract(boundary)
  expect(extracted.pages).toHaveLength(10000)
  expect(extracted.pages[0]).toBe('0')
  expect(extracted.pages[9999]).toBe('1')
  expect(evidence(extracted, 'line 2')).toMatch(/^\[p\. 2\] 0\n/)
  expect(evidence(extracted, 'line 10003')).toMatch(/^\[p\. 10003\] 1\n/)
  expect(evidence(extracted, 'page 10003')).toMatch(/^\[p\. 10003\] 1\n/)

  const secret = 'synthetic-limit-secret'
  for (const name of ['too-many.jsonl', 'too-many.ndjson']) {
    const error = await extract(
      new File([`{"v":"${secret}"}\n`.repeat(10001)], name),
    ).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Error)
    const message = (error as Error).message
    expect(message).toMatch(/10,000 records/)
    expect(message).not.toContain(secret)
    expect(message).not.toMatch(/SyntaxError|Unexpected|position/i)
  }

  expect((await extract(new File(['0\n'.repeat(10001)], 'plain.txt'))).pages).toHaveLength(1)
})

it('reports an earlier malformed physical line before enforcing the 10,000-record limit', async () => {
  const secret = 'synthetic-malformed-secret'
  const cases: [string, number][] = [
    [`{"id":1}\n${secret}\n` + '0\n'.repeat(10005), 2],
    ['0\n'.repeat(9999) + `\n${secret}\n` + '0\n'.repeat(5), 10001],
  ]
  for (const [body, line] of cases) {
    const error = await extract(new File([body], 'bad-large.jsonl')).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Error)
    const message = (error as Error).message
    expect(message).toMatch(new RegExp(`line ${line}\\b`))
    expect(message).not.toContain(secret)
    expect(message).not.toMatch(/10,000 records|SyntaxError|Unexpected|position/i)
  }
})

it('preserves multi-page ranking order and budget caps in evidence without quadratic scans', () => {
  const repeatedPage = 'alpha beta ' + 'x'.repeat(850) + 'alpha beta tail'
  const multi = { name: 'notes.txt', pages: [repeatedPage, 'alpha second', 'gamma third'] }
  const fullLines = evidence(multi, 'alpha beta', 4800).split('\n')
  expect(fullLines.map((line) => line.slice(0, 6))).toEqual(['[p. 1]', '[p. 2]', '[p. 1]', '[p. 3]'])

  const tight = evidence(multi, 'alpha beta', 1700)
  expect(tight.length).toBeLessThanOrEqual(1700)
  expect(tight.split('\n').map((line) => line.slice(0, 6))).toEqual(['[p. 1]', '[p. 2]'])

  const pages = Array.from({ length: 10000 }, (_, i) => `{"id":${i + 1},"tag":"alpha"}`)
  pages[4999] = '{"id":5000,"tag":"alpha beta"}'
  pages[9998] = '{"id":9999,"tag":"alpha beta gamma"}'
  const top = evidence({ name: 'many.jsonl', pages }, 'alpha beta gamma', 2500)
  expect(top.length).toBeLessThanOrEqual(2500)
  expect(top.split('\n')).toEqual([
    '[p. 9999] {"id":9999,"tag":"alpha beta gamma"}',
    '[p. 5000] {"id":5000,"tag":"alpha beta"}',
    '[p. 1] {"id":1,"tag":"alpha"}',
  ])
})

it.each(['chat.jsonl', 'chat.ndjson'])(
  'cites physical line numbers across skipped blank lines in %s and supports page N or line N lookup',
  async (name) => {
    const longRecord = JSON.stringify({ role: 'user', text: 'alpha beta ' + 'x'.repeat(860) + ' alpha beta tail' })
    const body = `\n${longRecord}\r\n\r\n \t\n{"role":"assistant","text":"alpha cobalt"}\n`
    const source = await extract(new File([body], name))
    expect(source.pages).toHaveLength(2)
    expect(evidence(source, 'alpha beta', 4800).split('\n').map((line) => line.slice(0, 6))).toEqual([
      '[p. 2]',
      '[p. 5]',
      '[p. 2]',
    ])
    expect(evidence(source, 'line 5')).toMatch(/^\[p\. 5\] \{"role":"assistant","text":"alpha cobalt"\}/)
    expect(evidence(source, 'page 5')).toMatch(/^\[p\. 5\] \{"role":"assistant","text":"alpha cobalt"\}/)
    expect(evidence(source, 'line 2')).toMatch(/^\[p\. 2\] /)
    expect(evidence(source, 'line 3')).toMatch(/^\[p\. 2\] /)
  },
)

it('does not enable line N lookup or alter citation behavior for non-JSONL files', () => {
  const pdf = { name: 'report.pdf', pages: ['alpha', 'beta'] }
  expect(evidence(pdf, 'line 2')).toMatch(/^\[p\. 1\] alpha/)
  expect(evidence(pdf, 'page 2')).toMatch(/^\[p\. 2\] beta/)

  const json = { name: 'data.json', pages: ['alpha', 'beta'] }
  expect(evidence(json, 'line 2')).toMatch(/^\[p\. 1\] alpha/)
})

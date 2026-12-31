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

import { expect, it } from 'vitest'
import { extract } from './documents'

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

import * as Picker from 'expo-image-picker'
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator'
import { getThumbnailAsync } from 'expo-video-thumbnails'
import * as Documents from 'expo-document-picker'
import { File, Paths, Directory } from 'expo-file-system'
import { randomUUID } from 'expo-crypto'
import { shareAsync } from 'expo-sharing'
import { asMarkdown, type Picture, type Chat } from './chats'
import { phone } from './yuri'

const pictures = new Directory(Paths.document, 'attachments')
export function clearUnusedPictures(chats: Chat[]) {
  if (!pictures.exists) return
  const files = pictures.list().filter((item): item is File => item instanceof File)
  collect(
    files.map((item) => ({ uri: item.uri })),
    chats,
  )
}
const safe = (p: Picture) =>
  p.uri.startsWith(pictures.uri) && /^[a-f0-9-]+\.jpg$/i.test(p.uri.slice(pictures.uri.length))
export function collect(unused: Picture[], chats: Chat[]) {
  const retained = new Set(
    chats.flatMap((c) => c.messages.flatMap((m) => m.pictures?.map((p) => p.uri) || [])),
  )
  for (const item of unused)
    if (safe(item) && !retained.has(item.uri)) {
      const f = new File(item.uri)
      if (f.exists) f.delete()
    }
}
export async function pickMedia(slots: number) {
  if (slots < 1) throw Error('Remove a picture before adding more.')
  const result = await Picker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    quality: 0.85,
  })
  if (result.canceled) return []
  const asset = result.assets[0],
    frames: Picture[] = []
  if (!pictures.exists) pictures.create({ intermediates: true })
  const isClip = asset.type === 'video'
  const count = isClip ? Math.min(slots, Math.max(1, Math.ceil((asset.duration || 0) / 500))) : 1
  try {
    for (let i = 0; i < count; i++) {
      const time = Math.round(((asset.duration || 0) * (i + 0.5)) / count)
      const src = isClip ? (await getThumbnailAsync(asset.uri, { time, quality: 0.8 })).uri : asset.uri
      const max = isClip ? 512 : 1024
      const image = await manipulateAsync(
        src,
        [
          {
            resize:
              asset.width > asset.height
                ? { width: Math.min(asset.width || max, max) }
                : { height: Math.min(asset.height || max, max) },
          },
        ],
        { compress: 0.82, format: SaveFormat.JPEG },
      )
      const dest = new File(pictures, randomUUID() + '.jpg')
      await new File(image.uri).move(dest)
      frames.push({ uri: dest.uri, ...(isClip ? { time: time / 1000 } : {}) })
      if (isClip && src.startsWith(Paths.cache.uri)) new File(src).delete()
    }
    return frames
  } catch (e) {
    collect(frames, [])
    throw e
  } finally {
    if (asset.uri.startsWith(Paths.cache.uri)) {
      const item = new File(asset.uri)
      if (item.exists) item.delete()
    }
  }
}
export async function readFiles(limit: number) {
  const selection = await Documents.getDocumentAsync({
    type: '*/*',
    multiple: true,
    copyToCacheDirectory: true,
  })
  if (selection.canceled) return []
  try {
    if (selection.assets.length > limit) throw Error('Choose up to ' + limit + ' more files.')
    const output = []
    for (const doc of selection.assets) {
      const f = new File(doc.uri)
      const pdf = doc.mimeType === 'application/pdf' || /\.pdf$/i.test(doc.name)
      if (!pdf && f.size > 150000) throw Error('Choose text files under 150 KB.')
      const text = pdf ? await phone.pdf(doc.uri) : await f.text()
      if (text.includes('\0')) throw Error('Choose a text file or PDF.')
      output.push({ name: pdf ? doc.name + '.txt' : doc.name, text })
    }
    return output
  } finally {
    for (const doc of selection.assets) {
      const f = new File(doc.uri)
      if (f.uri.startsWith(Paths.cache.uri) && f.exists) f.delete()
    }
  }
}
export async function exportText(name: string, content: string) {
  const file = new File(Paths.cache, name.replace(/[^\w.-]/g, '_').slice(-80) || 'x1.txt')
  if (file.exists) file.delete()
  file.create()
  await file.write(content)
  await shareAsync(file.uri, { mimeType: 'text/plain' })
}
export const exportChat = (chat: Chat) => exportText('x1-chat.md', asMarkdown(chat))

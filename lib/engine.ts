import { readFileSync } from 'node:fs'
import models from '@/desktop/models.json'
export function activeModel() {
  const file = process.env.X1_ACTIVE_MODEL
  if (file) {
    try {
      const selected = readFileSync(file, 'utf8')
      if (models.some(m => m.id === selected)) return selected
    } catch { /* starting up */ }
  }
  return MODEL
}
export const MODEL = 'Qwen3.5-0.8B'
export const ENGINE = process.env.X1_ENGINE_URL || 'http://127.0.0.1:8080'
export function engineHeaders() {
  return {
    'Content-Type': 'application/json',
    ...(process.env.X1_ENGINE_KEY ? { Authorization: 'Bearer ' + process.env.X1_ENGINE_KEY } : {}),
  }
}

export function checkEngine() {
  return fetch(ENGINE + '/health', {
    headers: engineHeaders(), cache: 'no-store', signal: AbortSignal.timeout(5000),
  })
}

export function imagePart(src: string) {
  const bytes = src.replace(/^data:image\/[^;]+;base64,/i, '')
  const mime = bytes.startsWith('/9j/') ? 'jpeg' : bytes.startsWith('UklGR') ? 'webp' :
    bytes.startsWith('R0lG') ? 'gif' : 'png'
  return { type: 'image_url', image_url: { url: 'data:image/' + mime + ';base64,' + bytes } }
}

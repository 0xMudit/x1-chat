import { mkdtemp, stat, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { commands, plan, speech } from './yuri.cjs'

// On Windows set X1_TEST_SPEECH=1 to exercise local English recognition.
// Both directions use a generated WAV, never the default microphone or speakers.
const enabled=process.platform==='win32' && process.env.X1_TEST_SPEECH==='1'
it.runIf(enabled).each([
  ['Hey Yuri','wake'],
  ['What time is it','time'],
  ['Switch to dark mode','dark'],
  ['Stop listening','stop'],
])('recognizes the spoken command %s',async(text,kind)=>{
  const dir=await mkdtemp(join(tmpdir(),'x1-voice-'))
  const wave=join(dir,'command.wav')
  try {
    await speech({mode:'speak',text,wave}).done
    expect((await stat(wave)).size).toBeGreaterThan(44)
    if(kind==='wake'){
      const result=await speech({mode:'wake',commands:['hey yuri','stop listening','stop yuri'],wave}).done
      expect(result.text.toLowerCase()).toBe('hey yuri')
      expect(result.confidence).toBeGreaterThanOrEqual(0.76)
      return
    }
    const result=await speech({mode:'listen',commands,wave}).done
    expect(result.grammar).toBe('commands')
    expect(result.confidence).toBeGreaterThanOrEqual(0.55)
    expect(plan(result.text).kind).toBe(kind)
  } finally {
    await unlink(wave).catch(()=>{})
    await rmdir(dir)
  }
},120000)

it.runIf(enabled)('waits for an explicit follow-up before accessing the audio input', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'x1-prepared-'))
  const wave = join(dir, 'fixture.wav')
  try {
    await speech({mode:'speak', text:'What time is it', wave}).done
    let prepared!: () => void
    const waiting = new Promise<void>(resolve => { prepared = resolve })
    let opened = 0
    const task = speech({mode:'listen',commands,wave,prepare:true}, () => { opened++ }, prepared)
    try {
      await Promise.race([waiting, task.done.then(() => { throw Error('Exited early') })])
      expect(opened).toBe(0)
      expect(task.begin()).toBe(true)
      expect(task.begin()).toBe(false)
      const result = await task.done
      expect(opened).toBe(1)
      expect(plan(result.text).kind).toBe('time')
    } finally { task.cancel() }
  } finally {
    await unlink(wave).catch(()=>{})
    await rmdir(dir)
  }
},120000)

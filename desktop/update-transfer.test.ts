import {it,expect} from 'vitest'
import {randomBytes} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import blocks from '../scripts/patch-blocks.cjs'
import transfer from './update-transfer.cjs'

const url='https://example.org/patch'
const data=randomBytes(1100011)
function fixture(mode='normal',offset=0){
  const abort=new AbortController()
  const output:Buffer[]=[data.subarray(0,offset)]
  const ranges:string[]=[]
  const received:number[]=[]
  const request=async(target:string,{headers}:{headers:{Range:string}})=>{
    ranges.push(headers.Range)
    const [start,last]=headers.Range.slice(6).split('-').map(Number)
    const status=mode==='ignore'?200:206
    const part=status===200?data:data.subarray(start,last+1)
    if(mode==='pause' && ranges.length===3)abort.abort()
    if(mode==='drop' && ranges.length===2)throw Error('Interrupted')
    return {ok:true,status,url:target,headers:new Headers({'content-range':mode==='bad'?'bytes 0-1/2':'bytes '+start+'-'+last+'/'+data.length}),
      body:[mode==='short'?part.subarray(1):part]}
  }
  const run=()=>transfer.receive({url,offset,limit:data.length,signal:abort.signal,request,headers:{},
    write:async(b:Buffer)=>{output.push(b)},progress:(n:number)=>received.push(n),touch:()=>{},parallel:true})
  return {run,ranges,received,content:()=>Buffer.concat(output)}
}
it('assembles three exact ranges in file order and resumes from the local prefix',async()=>{
  const test=fixture('normal',1234)
  expect(await test.run()).toBe(data.length)
  expect(test.ranges).toHaveLength(3)
  expect(test.received.at(-1)).toBe(data.length)
  expect(test.content().equals(data)).toBe(true)
})
it('streams an ordinary reply once if the host ignores Range',async()=>{
  const test=fixture('ignore')
  await test.run()
  expect(test.ranges).toHaveLength(1)
  expect(test.content().equals(data)).toBe(true)
})
it.each(['bad','short','drop','pause'])('leaves only a valid prefix after %s',async mode=>{
  const test=fixture(mode)
  await expect(test.run()).rejects.toThrow()
  expect(test.content().length).toBeLessThan(data.length)
  if(mode!=='short') expect(test.content().equals(data.subarray(0,test.content().length))).toBe(true)
})

function entry(name:string,body:Buffer){
  const header=Buffer.alloc(30)
  header.writeUInt32LE(0x04034b50)
  header.writeUInt32LE(body.length,18);header.writeUInt32LE(body.length,22)
  header.writeUInt16LE(name.length,26)
  return Buffer.concat([header,Buffer.from(name),body])
}
it('reuses matching GPU and speech blocks and includes changed files',()=>{
  const gpu=entry('resources/engine/vulkan/code.dll',data)
  const speech=entry('resources/engine/speech/sound.dll',data)
  const updated=entry('resources/app/automation/driver.cjs',randomBytes(18000))
  const release=Buffer.concat([gpu,speech,updated])
  const prior=Buffer.concat([gpu,speech,entry('resources/app/automation/driver.cjs',randomBytes(18000))])
  const patch=blocks.buildPatch(release,prior,()=>true)
  expect(patch.parts.filter((p:unknown[])=>p[0]).map((p:unknown[])=>p[0])).toEqual(['resources/engine/vulkan/code.dll','resources/engine/speech/sound.dll'])
  expect(gunzipSync(patch.compressed).includes(updated)).toBe(true)
  expect(patch.compressed.length).toBeLessThan(25000)
  expect(()=>blocks.buildPatch(entry('resources/model/weights.gguf',data),prior,()=>true)).toThrow('Model-free')
})

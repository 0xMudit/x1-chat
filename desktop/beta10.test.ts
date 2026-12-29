import {it,expect,vi} from 'vitest'
import {mkdtemp,writeFile,readFile,mkdir,link,rm,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {project} from './project.cjs'
import {research,parse} from './research.cjs'
import {flags} from './care.cjs'
import {evidence} from '../lib/documents'
import {changeLines} from '../components/ProjectEditor'
import {expand} from '../components/Workflows'
it('only writes a reviewed file in an explicitly opened project and backs up the original',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'x1-code-')),src=join(dir,'project')
 try{
 await mkdir(src)
 const file=join(src,'script.js')
 await writeFile(file,'one')
 await writeFile(join(src,'.env'),'fake')
 await writeFile(join(src,'credentials.json'),'fake')
 await writeFile(join(src,'app.exe'),'fake')
 await writeFile(join(src,'hard.ts'),'hard')
 await link(join(src,'hard.ts'),join(dir,'outside.ts'))
 const p=await project(src,join(dir,'backup'))
 expect(p.files).toEqual(['hard.ts','script.js'])
 await expect(p.read('../outside.ts')).rejects.toThrow()
 await expect(p.read('hard.ts')).rejects.toThrow()
 await expect(p.save('script.js','two','one',async()=>true)).rejects.toThrow()
 expect(await p.read('script.js')).toBe('one')
 expect(await p.save('script.js','two','one',async()=>false)).toBeNull()
 expect(await readFile(file,'utf8')).toBe('one')
 const backup=await p.save('script.js','two','one',async()=>true)
 expect(await readFile(backup!,'utf8')).toBe('one')
 expect(await readFile(file,'utf8')).toBe('two')
 await writeFile(file,'edited elsewhere')
 await expect(p.save('script.js','three','two',async()=>true)).rejects.toThrow()
 expect(await readFile(file,'utf8')).toBe('edited elsewhere')
 }finally{await rm(dir,{recursive:true,force:true})}
})
it('shows full added and removed lines',()=>{
 expect(changeLines('a\nb\nc','a\nd\ne\nc')).toEqual({start:2,removed:['b'],added:['d','e']})
})
it.each(['go to google and search urbanization and down the notes','Search Google for urbanization and download notes','Download study notes on urbanization','Yuri, Google urbanization then save notes.'])('interprets %s',text=>{
 expect(parse(text)).toMatchObject({topic:'urbanization',notes:true,url:'https://www.google.com/search?q=urbanization'})
})
it('never sends ordinary text or multiline pasted content to the browser',()=>{
 expect(parse('What is urbanization?')).toBeUndefined()
 expect(parse('search google for cats\nprivate notes')).toBeUndefined()
 expect(parse('Google A & B')?.url).toContain('A%20%26%20B')
})
it('does not search or save without confirmation',async()=>{
 const open=vi.fn()
 await research('search Google for urbanization and download notes',{authorize:async()=>false,open,dir:tmpdir(),current:()=>true,ask:vi.fn(),get:vi.fn()})
 expect(open).not.toHaveBeenCalled()
})
it('saves a new plain text file with a real reference format and no path traversal',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'x1-research-'))
 const open=vi.fn()
 vi.useFakeTimers({toFake:['Date']})
 try{
 vi.setSystemTime(new Date('2026-01-01T23:59:59Z'))
 const done=await research('Google ../../urbanization and save notes',{open,current:()=>true,authorize:async()=>true,dir,
 get:async()=>{
   vi.setSystemTime(new Date('2026-01-02T23:59:59Z'))
   return Response.json({query:{pages:[{pageid:22,index:1,title:'Example',extract:'A short example source about the growth of cities and towns over time.'}]}})
 },
 ask:async()=>{
   vi.setSystemTime(new Date('2026-01-03T00:00:01Z'))
   return 'Cities grow [1]'
 }})
 expect(done?.reply).toContain('Downloads')
 expect(open).toHaveBeenCalledTimes(1)
 const [file]=await readdir(dir)
 expect(file).toMatch(/\.txt$/)
 const saved=await readFile(join(dir,file),'utf8')
 expect(saved).toContain('Retrieved: 2026-01-02 (UTC)')
 expect(saved).toContain('https://en.wikipedia.org/?curid=22')
 }finally{vi.useRealTimers();await rm(dir,{recursive:true,force:true})}
})
it('uses the relevant page and bounds document context',()=>{
 const result=evidence({name:'x',pages:['Ferns '.repeat(500),'Cobalt blue']},'Find cobalt',200)
 expect(result.startsWith('[p. 2] Cobalt blue')).toBe(true)
 expect(result.length).toBeLessThanOrEqual(200)
})
it('expands editable templates without evaluating replacement tokens',()=>{
 expect(expand('Write {text} for {recipient}',{text:'$&',recipient:'Ada'})).toBe('Write $& for Ada')
})
it('bounds CPU presets and idle flags',()=>{
 expect(flags({mode:'Quiet',idle:5},8)).toEqual(['--threads','2','--threads-batch','2','--sleep-idle-seconds','300'])
 expect(flags({mode:'fast --foo',idle:-1},8)).toEqual([])
})

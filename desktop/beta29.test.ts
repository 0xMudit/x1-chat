import {it,expect} from 'vitest'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const {project}=require('./project.cjs')
const {csvTable}=require('./web-task.cjs')
const {steps,request}=require('./web-plan.cjs')
it('validates browser plans for comparisons and tabular data',()=>{
 const plan=steps(request('Browser task: open example.org then open in new tab example.com then compare prices then save table as CSV'))
 expect(plan.map((p:{op:string})=>p.op)).toEqual(['open','new tab','compare prices','save table'])
})
it('quotes browser CSV and prevents formula evaluation',()=>{
 expect(csvTable([['price',' a,b',' =4+1','@x']])).toBe('"price","a,b","\'=4+1","\'@x"')
})
it('finds new and modified files, excludes private paths and rejects stale saves',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'x1-refresh-'))
 try{
  await writeFile(join(dir,'test.md'),'Orchid')
  const repo=await project(dir,join(dir,'.backup'))
  await repo.build()
  const original=await repo.read('test.md')
  await writeFile(join(dir,'test.md'),'Clover')
  await writeFile(join(dir,'new.csv'),'Clover,15')
  await writeFile(join(dir,'passwords.csv'),'Clover,15')
  await repo.refresh()
  expect(await repo.query('Orchid')).toHaveLength(0)
  expect(await repo.query('Clover')).toHaveLength(2)
  await expect(repo.save('test.md','Rose',original,async()=>true)).rejects.toThrow('changed')
  await expect(repo.status()).rejects.toThrow('Git repository')
 }finally{await rm(dir,{recursive:true,force:true})}
})

it('checks syntax without running the proposed program',()=>{
 const {checkSyntax}=require('./project.cjs')
 expect(checkSyntax('main.js','throw Error("must not run")')).toContain('passed')
 expect(checkSyntax('main.js','function {}')).toContain('failed')
 expect(checkSyntax('data.json','{')).toContain('failed')
})
it('bounds editor prompts and includes only short diagnostics',()=>{
 const {reviewPrompt}=require('../extensions/vscode/extension.js')
 expect(reviewPrompt('','js',[])).toBeNull()
 expect(reviewPrompt('a'.repeat(3801),'js',[])).toBeNull()
 const prompt=reviewPrompt('let x','js',Array(12).fill({message:'a'.repeat(300)}))
 expect(prompt.length).toBeLessThan(1000)
 expect(prompt).toContain('let x')
})

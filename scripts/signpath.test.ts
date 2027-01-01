import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, it } from 'vitest'

const loadModule = createRequire(import.meta.url)
const yaml = loadModule('js-yaml')
const {JSDOM} = loadModule('jsdom')
const read = (file: string) => readFileSync(file, 'utf8')
type Step = {name?: string, if?: string, run?: string, uses?: string, with?: Record<string,unknown>}
const steps: Step[] = yaml.load(read('.github/workflows/windows-beta.yml')).jobs.build.steps
const index = (text:string) => {
  const n = steps.findIndex(s=>s.name?.includes(text))
  expect(n, text).toBeGreaterThanOrEqual(0)
  return n
}
const tag = "github.ref_type == 'tag'"
const beta = tag+" && contains(github.ref_name, '-beta.') && github.ref != 'refs/tags/v2.0.2-beta.34'"

it('limits the manifest-only exception to the Beta 34 tag and still verifies its update',()=>{
  const install=steps[index('Install, reconstruct')]
  expect(install.if).toBeUndefined()
  expect(install.run?.match(/-and \$env:GITHUB_REF -cne 'refs\/tags\/v2\.0\.2-beta\.34'/g)).toHaveLength(2)
  for(const name of ['Sign verified artifacts','Check the signed update','Publish the verified']){
    expect(steps[index(name)].if).toBe(tag)
  }
  const publish=steps[index('Publish the verified')].run
  expect(publish).toContain("if ($env:GITHUB_REF -ceq 'refs/tags/v2.0.2-beta.34')")
  expect(publish).toContain('docs/releases/2.0.2-beta.34.md')
  expect(read('docs/releases/2.0.2-beta.34.md')).toContain('no Windows publisher signature')
})

it('requires credentials and two separate manual approvals for other beta tags',()=>{
  const order = ['Validate revision','Require approved','Prepare unsigned','approval for app',
    'accept signed app','Package both','approval for installers','accept signed installers',
    'Install, reconstruct','Sign verified artifacts','Check the signed update','Publish the verified']
  const positions=order.map(index)
  expect(positions).toEqual([...positions].sort((a,b)=>a-b))
  expect(steps[index('Require approved')].if).toBe(beta)
  for(const group of ['app','installers']){
    const request=steps[index('approval for '+group)]
    expect(request.if).toBe(beta)
    expect(request.with?.['wait-for-completion']).toBe(true)
    expect(request.with?.['artifact-configuration-slug']).toContain('SIGNPATH_'+group.toUpperCase()+'_CONFIG')
    expect(request.with?.['github-artifact-id']).toContain('steps.artifact-'+group+'.outputs.artifact-id')
    expect(steps[index('accept signed '+group)].if).toBe(beta)
  }
  expect(steps[index('Install, reconstruct')].run?.match(/-Mode installed/g)).toHaveLength(2)
})
it('cannot upload signing inputs or publish a branch rehearsal',()=>{
  for(const step of steps){
    if(step.uses)expect(step.uses).toMatch(/@[a-f0-9]{40}$/)
    if(step.uses?.includes('upload-artifact')||step.uses?.includes('signing-request'))expect(step.if).toBe(beta)
    if(/sign-beta\.mjs|gh release create|check-beta-updater/.test(step.run||''))expect(step.if).toBe(tag)
  }
  expect(steps[index('signature gate rejects')].if).toBe("github.ref_type == 'branch'")
})
it('restricts each configuration to named first-party files at the requested version',()=>{
  for(const [group,files] of Object.entries({
    app:['X1 Chat.exe','X1Loader.exe','YuriWindow.exe','YuriPractice.exe'],
    installers:['X1-Chat-Setup-${version}.exe','X1-Chat-Update-${version}.exe']
  })){
    const doc = new JSDOM(read('build/signpath/'+group+'.xml'),{contentType:'text/xml'}).window.document as Document
    expect(doc.querySelector('parameter[name="version"]')?.getAttribute('required')).toBe('true')
    const entries=Array.from(doc.querySelectorAll('zip-file > pe-file'))
    expect(entries.map(e=>e.getAttribute('path')).sort()).toEqual(files.sort())
    expect(doc.querySelectorAll('authenticode-sign')).toHaveLength(files.length)
    for(const file of entries){
      expect(file.getAttribute('product-name')).toBe('X1 Chat')
      for(const key of ['product-version','file-version'])expect(file.getAttribute(key)).toBe('${version}')
      expect(file.querySelector('authenticode-sign')).toBeTruthy()
    }
  }
})

import { describe, it, expect } from 'vitest'
import { generateKeyPairSync, sign } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import release from './release.cjs'

const version = '2.0.2-beta.10'
const entry = (v: string, draft = false) => ({
  tag_name: 'v' + v, prerelease: v.includes('beta'), draft,
  assets: [{ name: release.manifestName, state: 'uploaded' }],
})
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const patch = gzipSync('headtail')
const src = Buffer.from('code')
const output = Buffer.from('headcodetail')
const meta = {
  version, channel: release.channel,
  patch: { name: 'X1-Chat-Patch-' + version + '.gz', bytes: patch.length, sha256: release.sha(patch) },
  update: { name: 'X1-Chat-Update-' + version + '.exe', bytes: output.length, sha256: release.sha(output) },
  parts: [[null,0,4],['runtime.bin',1,4,release.sha(src)],[null,0,4]],
}
const signed = (r = meta) => ({
  release: r, signature: sign(null,Buffer.from(JSON.stringify(r)),privateKey).toString('base64')
})

describe('Windows beta releases', () => {
  it('orders beta numbers numerically and skips drafts, unsupported and incomplete releases', () => {
    expect(release.latest([entry('2.0.2-beta.9'),entry(version),entry('2.0.3-beta.1',true),
      entry('2.0.3-rc.1'), { ...entry('2.1.0'),assets:[] }], '2.0.2-beta.4')).toBe(version)
  })
  it('does not downgrade, cross stable to beta or reapply the same version', () => {
    expect(release.latest([entry(version),entry('2.0.1')],version)).toBeUndefined()
    expect(release.latest([entry(version)],'2.0.1')).toBeUndefined()
    expect(release.latest([entry('2.0.2')],version)).toBe('2.0.2')
  })
  it('requires the pinned key and binds the signature to the release', () => {
    expect(release.authenticate(signed(),version,publicKey)).toEqual(meta)
    expect(() => release.authenticate(signed(),version,generateKeyPairSync('ed25519').publicKey)).toThrow()
    expect(() => release.authenticate(signed(),'2.0.3',publicKey)).toThrow()
    expect(() => release.authenticate({...signed(),release:{...meta,parts:[]}},version,publicKey)).toThrow()
  })
  it('never accepts the full model installer in place of an update', () => {
    const fake = {...meta,update:{...meta.update,name:'X1-Chat-Setup-' + version + '.exe'}}
    expect(() => release.authenticate(signed(fake),version,publicKey)).toThrow()
  })
  it('reconstructs an exact executable and falls back only for differing local input', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(),'x1-patch-'))
    try {
      fs.writeFileSync(path.join(root,'runtime.bin'),'_code')
      const out = (n: number) => path.join(root,String(n))
      expect(await release.rebuild(root,meta,patch,out(1))).toBe(true)
      expect(fs.readFileSync(out(1))).toEqual(output)
      await expect(release.rebuild(root,meta,Buffer.from('bad'),out(2))).rejects.toThrow()
      const altered = {...meta,update:{...meta.update,sha256:'0'.repeat(64)}}
      await expect(release.rebuild(root,altered,patch,out(3))).rejects.toThrow()
      const unsafe = {...meta,parts:[['../file',0,1,'']]}
      await expect(release.rebuild(root,unsafe,patch,out(4))).rejects.toThrow()
      fs.writeFileSync(path.join(root,'runtime.bin'),'_diff')
      expect(await release.rebuild(root,meta,patch,out(5))).toBe(false)
    } finally { fs.rmSync(root,{recursive:true,force:true}) }
  })
})

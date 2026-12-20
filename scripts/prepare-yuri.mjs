import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

if (process.platform === 'win32') {
  const root = join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319')
  const dir = 'runtime/win-x64'
  mkdirSync(dir,{recursive:true})
  execFileSync(join(root,'csc.exe'), [
    '/nologo','/target:exe','/platform:x64','/optimize+','/warn:0',
    '/out:' + join(dir,'YuriWindow.exe'),'/r:System.Drawing.dll','/r:System.Windows.Forms.dll',
    '/r:System.Web.Extensions.dll',
    ...['UIAutomationClient','UIAutomationTypes','WindowsBase'].map(name=>'/r:'+join(root,'WPF',name+'.dll')),
    join('desktop','YuriWindow.cs'),
  ],{stdio:'inherit',windowsHide:true})
}
if (process.platform==='win32') {
  const root=join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319')
  execFileSync(join(root,'csc.exe'),['/nologo','/target:winexe','/platform:x64','/optimize+','/out:'+join('runtime','win-x64','YuriPractice.exe'),'/r:System.Windows.Forms.dll','/r:System.Drawing.dll',join('desktop','YuriPractice.cs')],{stdio:'inherit',windowsHide:true})
}

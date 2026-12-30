// Only the signed-in Windows user's installed OCR packs. No files or network calls.
const {spawn}=require('node:child_process')
const script=String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.SoftwareBitmap,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime]
$method=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation?1'})[0]
function WaitForResult($op,$type){
 $task=$method.MakeGenericMethod($type).Invoke($null,@($op))
 $task.GetAwaiter().GetResult()
}
$stream=[System.IO.MemoryStream]::new([Convert]::FromBase64String([Console]::In.ReadToEnd()))
$decoder=WaitForResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync([System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($stream))) ([Windows.Graphics.Imaging.BitmapDecoder])
if($decoder.PixelWidth -gt 4096 -or $decoder.PixelHeight -gt 4096){throw 'Image too large'}
$bitmap=WaitForResult ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$reader=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$result=WaitForResult ($reader.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
$result.Lines | ForEach-Object {$_.Text}
`
function readText(image){
 if(typeof image!=='string'||image.length>6000000||!/^\/9j\/[a-zA-Z0-9+/=]+$/.test(image))throw Error('Choose a snapshot.')
 return new Promise((resolve,reject)=>{
   const cp=spawn(require('node:path').join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{windowsHide:true,timeout:18000})
   let out=''
   cp.stdout.setEncoding('utf8').on('data',chunk=>{if(out.length<20000)out+=chunk})
   cp.stderr.resume()
   cp.stdin.on('error',reject)
   cp.on('error',reject)
   cp.on('close',code=>code?reject(Error('Windows OCR unavailable')):resolve(out.trim().slice(0,20000)))
   cp.stdin.end(image)
 })
}
module.exports={readText}

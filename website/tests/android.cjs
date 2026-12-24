const ts=require("typescript"), fs=require("fs"),assert=require("node:assert/strict")
process.chdir(require("node:path").join(__dirname,".."))
const text=fs.readFileSync("lib/android.ts","utf-8")
const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText
const api={}
new Function("exports","require",js)(api,id=>require("../lib/"+id))
const fake=(v,n=1)=>({draft:false,prerelease:true,tag_name:"android-v"+v+"-beta."+n,assets:[{name:"X1-Chat-"+v+"-Android-Beta.apk",size:101,state:"uploaded",digest:"sha256:"+"a".repeat(64)}]})
const base=api.selectAndroid([])
const release=fake("0.5.10",8)
assert.equal(api.selectAndroid([fake("0.5.9"),release,fake("0.5.10",7),fake("0.4.0")]).tag,release.tag_name)
for(const bad of [{...release,draft:true},{...release,prerelease:false},{...release,tag_name:"v0.5.10-beta.8"},{...release,assets:[]},...([{digest:undefined},{size:-1},{size:1e10},{digest:"sha256:face"},{state:"new"},{name:"other.apk"}].map(change=>({...release,assets:[{...release.assets[0],...change}]})))]){
assert.deepEqual(api.selectAndroid([bad]),base)
}
assert.equal(api.androidUrl(api.selectAndroid([release])),"https://github.com/0xMudit/x1-chat/releases/download/android-v0.5.10-beta.8/X1-Chat-0.5.10-Android-Beta.apk")
console.log("12 release feed checks passed")

// No host callbacks, imports, filesystem, timers or network inside the guest.
// The caller terminates the entire worker on cancellation or wall timeout.
import variant from '@jitl/quickjs-singlefile-browser-release-sync'
import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core'

self.onmessage=async({data}:{data:{source:string;test:string}})=>{
 try{
  const engine=await newQuickJSWASMModuleFromVariant(variant)
  const vm=engine.newContext()
  try{
   vm.runtime.setMemoryLimit(8*1024*1024)
   vm.runtime.setMaxStackSize(256*1024)
   const deadline=Date.now()+500
   vm.runtime.setInterruptHandler(()=>Date.now()>deadline)
   const result=vm.evalCode(data.source+'\n;('+data.test+'\n) === true','test.js',{type:'global'})
   if(result.error){
    try{
     const value=vm.getProp(result.error,'message')
     try{
      self.postMessage({issue:vm.typeof(value)==='string'?vm.getString(value).slice(0,200)||'Exception':'Exception'})
     }finally{value.dispose()}
    }finally{result.error.dispose()}
   }else{
    try{self.postMessage({issue:vm.eq(result.value,vm.true)?'':'The check did not return true.'})}
    finally{result.value.dispose()}
   }
  }finally{vm.dispose()}
 }catch{self.postMessage({unavailable:true})}
}

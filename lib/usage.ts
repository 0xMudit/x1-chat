import {useDesk,saveDesk} from './workspace'

export type Meter={month:string;calls:number;input:number;output:number;limit:number;price:number;budget:number}
export function meter(value?:Meter,month=new Date().toISOString().slice(0,7)):Meter{
 const n=(v?:number)=>v&&Number.isFinite(v)&&v>0?v:0
 const current=value?.month===month?value:undefined
 return {month,calls:n(current?.calls),input:n(current?.input),output:n(current?.output),limit:n(value?.limit),price:n(value?.price),budget:n(value?.budget)}
}
export const estimate=(v:Meter)=>(v.input+v.output)*v.price/1e6
export const tokens=(s:string)=>Math.ceil(new TextEncoder().encode(s).length/4)
export function reserve(v:Meter,input:number){
 if(v.limit&&v.calls>=v.limit)throw Error('Monthly API request limit reached. Open API usage in Commands.')
 const next={...v,calls:v.calls+1,input:v.input+input}
 if(v.budget&&(!v.price||estimate(next)>=v.budget))throw Error('Estimated budget reached or price missing. Check API usage in Commands.')
 return next
}
export function recordRequest(input:number){
 const entry=reserve(meter(useDesk.getState().meter),input)
 saveDesk({meter:entry})
 return (answer:string)=>{
  const current=meter(useDesk.getState().meter)
  if(current.month===entry.month)saveDesk({meter:{...current,output:current.output+tokens(answer)}})
 }
}

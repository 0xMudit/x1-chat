import { create } from 'zustand'

export const palettes=['Midnight','Sunset','Paper','OLED Black'] as const
export const defaults={
  name:'', dark:'Midnight', auto:false, day:7, night:19, layout:'Balanced',
  density:'Comfortable', type:'System', wall:'Dawn', width:804, rail:258, tint:'',
  favorites:[] as string[], recent:[] as string[], order:[] as string[],
  badges:{} as Record<string,string>, panel:440, speech:'Balanced', ghost:true
}
export type Preferences=typeof defaults
const key='x1.refined.1'
export const useLook=create<Preferences>(()=>defaults)
export function setLook(patch:Partial<Preferences>){
  useLook.setState(patch)
  try{localStorage.setItem(key,JSON.stringify(useLook.getState()))}catch{/* session only */}
}
export function loadLook(){
  try{
    const data=JSON.parse(localStorage.getItem(key)||'{}')
    const next={...defaults}
    for(const k of Object.keys(defaults) as (keyof Preferences)[]){
      const v=data[k]
      if(Array.isArray(defaults[k])){
        if(Array.isArray(v)&&v.every(x=>typeof x==='string'))Object.assign(next,{[k]:v.slice(0,300)})
      }else if(typeof v===typeof defaults[k] && v!==null && !Array.isArray(v))Object.assign(next,{[k]:v})
    }
    if(!/^#[a-f0-9]{6}$/i.test(next.tint))next.tint=''
    useLook.setState(next)
  }catch{/* use defaults */}
}
export function daylight(h:number,start:number,end:number){
  return start<end?h>=start&&h<end:h>=start||h<end
}
export function period(t:number,now=new Date()){
  const start=new Date(now.getFullYear(),now.getMonth(),now.getDate())
  if(t>=+start)return 'Today'
  start.setDate(start.getDate()-1)
  if(t>=+start)return 'Yesterday'
  start.setDate(start.getDate()-5)
  return t>=+start?'Last 7 days':'Earlier'
}
export function placeBefore(items:string[],from:string,to:string){
  if(!items.includes(from)||!items.includes(to)||from===to)return items
  const next=items.filter(item=>item!==from)
  next.splice(next.indexOf(to),0,from)
  return next
}
export function rememberTool(key:string){
  const {recent}=useLook.getState()
  if(recent[0]!==key)setLook({recent:[key,...recent.filter(x=>x!==key)].slice(0,8)})
}
export function readableInk(hex:string){
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  return r*.2126+g*.7152+b*.0722>.179?'0 0% 0%':'0 0% 100%'
}
export function hsl(hex:string){
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2
  const h=!d?0:hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d
  return ((h*60+360)%360)+' '+(d?100*d/(1-Math.abs(2*l-1)):0)+'% '+100*l+'%'
}

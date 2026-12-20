import {useEffect,useRef,useState} from 'react'
export function ImageTools({src,change,close}:{src:string;change:(url:string)=>void;close:()=>void}){
 const ref=useRef<HTMLCanvasElement>(null)
 const [start,set]=useState<number[]>(),[mode,choose]=useState('Crop'),[size,show]=useState('')
 useEffect(()=>{const image=new Image();image.onload=()=>{
  const c=ref.current;if(!c)return
  const scale=Math.min(1,2048/Math.max(image.width,image.height))
  c.width=image.width*scale;c.height=image.height*scale;c.getContext('2d')!.drawImage(image,0,0,c.width,c.height)
  show(image.width+' × '+image.height)
 };image.src=src},[src])
 function point(e:React.PointerEvent<HTMLCanvasElement>){const c=e.currentTarget,r=c.getBoundingClientRect()
  return [Math.min(c.width,Math.max(0,(e.clientX-r.x)*c.width/r.width)),Math.min(c.height,Math.max(0,(e.clientY-r.y)*c.height/r.height))]}
 return <div className="mx-auto max-w-xl space-y-2 rounded-xl border bg-background p-3 text-xs">
 <div className="flex items-center gap-3">{size}{['Crop','Redact'].map(x=><button key={x} className={x===mode?'text-primary':''} onClick={()=>choose(x)}>{x}</button>)}Drag a rectangle
 <button onClick={()=>{change(ref.current!.toDataURL('image/jpeg',.88));close()}}>Apply</button><button onClick={close}>Cancel</button></div>
 <canvas ref={ref} className="mx-auto max-h-56 max-w-full cursor-crosshair touch-none" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);set(point(e))}} onPointerUp={e=>{
 if(!start)return
 const [x,y]=point(e),c=e.currentTarget,ctx=c.getContext('2d')!,w=Math.abs(x-start[0]),h=Math.abs(y-start[1]),a=Math.min(x,start[0]),b=Math.min(y,start[1]);set(undefined)
 if(w<3||h<3)return
 if(mode==='Redact'){ctx.fillStyle='#000';ctx.fillRect(Math.floor(a),Math.floor(b),Math.ceil(w)+1,Math.ceil(h)+1)}
 else{const copy=ctx.getImageData(a,b,w,h);c.width=copy.width;c.height=copy.height;ctx.putImageData(copy,0,0);show(c.width+' × '+c.height)}
 }}/>
 </div>
}

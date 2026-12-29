import {createRoot} from 'react-dom/client'
import {Popup, type PopupSpec} from './Popup'
import '../app/popups.css'

declare global {
  interface Window {
    review:{
      read:()=>Promise<{spec:PopupSpec;light:boolean}>
      answer:(index:number)=>void
      ready:(height:number)=>void
    }
  }
}

window.review.read().then(({spec,light})=>{
  document.documentElement.dataset.theme=light?'light':'dark'
  const content=new MutationObserver(()=>{
    const popup=document.querySelector('.x1-popup')
    if(!popup)return
    content.disconnect()
    window.review.ready(popup.scrollHeight)
  })
  content.observe(document.body,{childList:true,subtree:true})
  createRoot(document.getElementById('review')!).render(
    <Popup standalone spec={spec} finish={i=>window.review.answer(i)}/>
  )
}).catch(()=>window.review.answer(0))

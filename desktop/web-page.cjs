// These functions run in the browser's isolated world. Return visible text and
// named controls, never form values, page scripts, storage or cookies.
function inspectPage(){
  const root=document.body
  if(!root)return {items:[],text:'',protected:false}
  const clean=s=>(s||'').replace(/\s+/g,' ').trim().slice(0,160)
  const visible=e=>{
    const style=getComputedStyle(e)
    return !!e.getClientRects().length&&style.visibility!=='hidden'&&style.display!=='none'&&style.opacity!=='0'&&!e.closest('[hidden],[inert],[aria-hidden="true"]')
  }
  const items=[],roots=[root]
  let protectedPage=false
  for(const scope of roots){
    for(const el of scope.querySelectorAll('*')){
      if(el.shadowRoot&&roots.length<60)roots.push(el.shadowRoot)
      if(!el.matches('a[href],button,input,textarea,select,[contenteditable="true"],[role="link"],[role="button"],[role="checkbox"],[role="textbox"],[role="searchbox"],[role="option"],[role="tab"],[role="menuitem"],[role="combobox"],h1,h2,h3,h4,[role="heading"],summary'))continue
      if(!visible(el))continue
      const attr=n=>el.getAttribute(n)||''
      const role=attr('role'),type=attr('type').toLowerCase(),tag=el.localName
      const input=el.matches('input,textarea,[contenteditable="true"],[role="textbox"],[role="searchbox"],[role="combobox"]')
      let kind=tag==='select'?'select':type==='checkbox'||role==='checkbox'?'checkbox':
        type==='radio'?'radio':el.matches('a[href],[role="link"]')?'link':
        el.matches('h1,h2,h3,h4,[role="heading"]')?'heading':
        input&&!['submit','reset','button','image'].includes(type)?'field':'button'
      const labels=[attr('aria-label'),attr('aria-labelledby').split(/\s+/).map(id=>el.getRootNode().getElementById(id)?.innerText).join(' '),
        ...Array.from(el.labels||[],l=>l.innerText),attr('placeholder'),attr('title'),
        kind==='button'&&tag==='input'?attr('value'):'',kind==='link'||kind==='button'||kind==='heading'?el.innerText:'',
        el.querySelector('img')?.alt,attr('name'),type==='search'||role==='searchbox'||attr('name')==='q'?'Search':''].map(clean).filter(Boolean)
      const sensitive=[...labels,attr('autocomplete'),el.id,attr('name')].join(' ')
      if(input&&(type==='password'||/\b(?:password|passcode|one.time.code|verification code|card number|security code|credit card|cc-|cvc|cvv|captcha|otp|bank account|api key|secret|social security)\b/i.test(sensitive))){
        protectedPage=true
        continue
      }
      if(!labels.length||items.length>=400||el.disabled||el.readOnly||attr('aria-disabled')==='true'||['hidden','password','file','image','reset'].includes(type))continue
      const url=tag==='a'?el.href:''
      if(url&&!/^https?:\/\//i.test(url)||el.hasAttribute('download'))continue
      items.push({el,meta:{kind,labels,url,checked:el.checked??(attr('aria-checked')==='true'),result:kind==='link'&&!!(el.querySelector('h2,h3')||el.closest('h2,h3,[role="heading"]'))}})
    }
  }
  const main=document.querySelector('article,main,[role=main]')||root
  return {items,protected:protectedPage,text:protectedPage?'':(main.innerText||'').slice(0,30000)}
}
const normalize=s=>s.toLowerCase().replace(/\s+/g,' ').trim()
function locate(items,step){
  const kinds={fill:['field'],search:['field'],select:['select'],check:['checkbox','radio'],uncheck:['checkbox'],click:['link','button','checkbox','radio','field']}
  const eligible=items.map((x,i)=>({...x,i})).filter(x=>!kinds[step.op]||kinds[step.op].includes(x.kind))
  if(step.index){
    const links=eligible.filter(x=>x.kind==='link'&&x.url)
    const results=links.filter(x=>x.result)
    return (step.results?results:links)[step.index-1]
  }
  const raw=normalize(step.label||'search')
  const simple=raw.replace(/^(?:the |a )/,'').replace(/ (?:box|button|link|field|input|dropdown)$/,'')
  for(const match of [s=>s===raw,s=>s===simple,s=>simple.length>2&&s.includes(simple)]){
    const candidates=eligible.filter(x=>x.labels.some(v=>match(normalize(v))))
    if(candidates.length>1)throw Error('Several controls match. Give the exact label or choose a numbered link.')
    if(candidates.length===1)return candidates[0]
  }
}
function restricted(label){
  return /(?:\b(?:buy|pay|purchase|checkout|subscribe|donate|delete|remove account|transfer money|place order|send money|sign in|log in|install|download|grant access|password|captcha|verify identity|upload)\b|credit.?card)/i.test(label)
}
async function snapshot(page){
  const world=page.mainFrame().isolatedRealm()
  const handle=await world.evaluateHandle(inspectPage)
  try{
    const body=await handle.evaluate(s=>({items:s.items.map(x=>x.meta),text:s.text,protected:s.protected}))
    if(body.protected)throw Error('A protected field is visible. Complete sensitive steps yourself.')
    return {...body,handle}
  }catch(e){await handle.dispose().catch(()=>{});throw e}
}
module.exports={snapshot,locate,restricted}

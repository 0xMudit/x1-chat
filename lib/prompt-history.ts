// A small, local recency list. It never goes into the model's system prompt.
export type PromptExample = {chat:string; text:string; uses:number}
export const HISTORY_LIMIT = 40

const sensitive = /\b(passwords?|passcode|otp|pin|secret|tokens?|credentials?|card|phone|email|address|ssn|api[_-]?key|key|iban|account|bearer|private|confidential|passport|salary|bank|cvv)\b|https?:|www\.|[\\/@<>{}=]|[\d .()-]{6,}|[a-z0-9_-]{28,}/i
const excluded = /^(?:(?:please|always) )?(?:(?:do not|don't) remember|forget|remember|my |call me|i (?:am |live |work |prefer |like |use )|reply in|answer in|respond in|open |search |launch |send |post |buy |run |download |delete |yuri\b|hey yuri\b|what (?:did i ask|do you (?:know|remember) about me))/i

function eligible(text:string){
  return text.length>=6 && text.length<=140 && !/[\r\n\t]/.test(text) &&
    !sensitive.test(text) && !excluded.test(text) && /\p{L}/u.test(text)
}

export function validExample(item:PromptExample){
  return !!item && typeof item.chat==='string' && !!item.chat && !item.chat.startsWith('temp-') &&
    typeof item.text==='string' && eligible(item.text) &&
    Number.isInteger(item.uses) && item.uses>0 && item.uses<=99
}

export function learnPrompt(history:PromptExample[],chat:string,raw:string){
  const text=raw.trim().replace(/ +/g,' ')
  if(raw.length>160 || !chat || chat.startsWith('temp-') || !eligible(text))return history
  const index=history.findIndex(item=>item.chat===chat && item.text.toLowerCase()===text.toLowerCase())
  const uses=Math.min(99,(history[index]?.uses || 0)+1)
  return [{chat,text,uses},...history.filter((_,i)=>i!==index)].slice(0,HISTORY_LIMIT)
}

export type PromptContext = {chat?:string;category?:string;folders?:Record<string,string>}
export type Match = {text:string; label:'Recent'|'Frequent'|'In this chat'|'In category'|'Phrase'}

// Match the entire prompt first. Then try the longest matching tail of the
// draft against a word boundary, so "Teach me SQL step b" can reuse "step by step".
export function rankedMatches(input:string,history:PromptExample[],context:PromptContext):Match[]{
  if(context.chat?.startsWith('temp-') || sensitive.test(input))return []
  const pool=new Map<string,{text:string; uses:number; age:number; same:boolean; category:boolean; full:boolean; length:number}>()
  const parts=input.split(' ')
  const tails:string[]=[]
  for(let n=Math.min(5,parts.length);n>0;n--){
    const part=parts.slice(-n).join(' ')
    if(part.trim().length>=4 && (n>=2 || part.trim().length>=5))tails.push(part)
  }
  history.slice(0,HISTORY_LIMIT).forEach((item,age)=>{
    if(!validExample(item))return
    const same=item.chat===context.chat
    const folder=context.folders?.[item.chat]
    if(folder && folder!==context.category && !same)return
    const lower=item.text.toLowerCase()
    const full=lower.startsWith(input)
    let text=item.text
    let length=input.length
    if(!full){
      const tail=tails.find(t=>(' '+lower).includes(' '+t))
      if(!tail)return
      const start=(' '+lower).indexOf(' '+tail)
      const ending=item.text.slice(start+tail.length)
      if(!ending.trim())return
      text=input+ending
      length=tail.length
    }
    const key=text.trimEnd().toLowerCase()
    if(key===input.trimEnd() || text.length>190)return
    const prior=pool.get(key)
    pool.set(key,{text:prior?.text||text,uses:(prior?.uses||0)+item.uses,age:prior?.age??age,
      same:same||!!prior?.same,category:!!folder||!!prior?.category,full:full||!!prior?.full,
      length:Math.max(length,prior?.length||0)})
  })
  const rows=Array.from(pool.values()).map(row=>({
    ...row,score:(row.full?100:Math.min(20,row.length))+(row.same?12:row.category?6:0)
      +Math.log2(Math.min(16,row.uses))*5-row.age/6
  }))
  return rows.sort((a,b)=>b.score-a.score).map(row=>({
    text:row.text,label:!row.full?'Phrase':row.same?'In this chat':row.category?'In category':row.uses>1?'Frequent':'Recent'
  }))
}

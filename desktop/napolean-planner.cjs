const {plan,help}=require('./napolean-plan.cjs')
const {infer}=require('./yuri-tasks.cjs')
const system=[
  'Turn one PC task into a JSON array of 1 to 4 short commands. Return JSON only. If unsupported, return [].',
  'Open only Calculator, Notepad, Paint, File Explorer, Downloads, Documents, Desktop, Pictures, Music or Videos.',
  'A file search must include the requested folder, file type and any size constraint.',
  'For an explicit public web search return one command using a verbatim search term. Never invent destinations, numbers, text, or actions.',
  'Examples: "I need Calculator and Paint ready" -> ["open Calculator","open Paint"].',
  '"Which Downloads PDFs exceed 20 MB?" -> ["find PDFs over 20 MB in Downloads"].',
  '"Google the topic city planning" -> ["search the web for city planning"].'
].join('\n')

// Only accept simple actions from untrusted model output. Never recurse, delegate
// actions or turn generated text into an arbitrary command or URL.
function validate(goal,raw){
  const input=goal.toLowerCase()
  const commands=JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,''))
  if(!Array.isArray(commands)||!commands.length||commands.length>4)throw Error('Invalid plan')
  const steps=[],lines=[]
  for(const cmd of commands){
    if(typeof cmd!=='string'||cmd.length>220||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(cmd))throw Error('Invalid command')
    const result=plan('/napolean '+cmd)
    const step=result?.steps?.[0]
    if(result?.steps?.length!==1||!step||step.delegate||step.report)throw Error('Unsupported command')
    if(step.scope==='apps'){
      if(!input.includes(step.target)||steps.some(s=>s.target===step.target))throw Error('Unexpected app')
      lines.push('Open '+step.target)
    }else if(step.scope==='web'){
      const query=new URL(step.url).searchParams.get('q')
      if(commands.length!==1||step.shopping||!query||!input.includes(query.toLowerCase())||
        !/\b(?:online|web|internet|google)\b/i.test(goal))throw Error('Unexpected web request')
      lines.push('Search Google in your default browser for “'+query+'”')
    }else if(step.scope==='files'){
      if(!input.includes(step.folder)||!/\b(files?|pdfs?|images?|photos?|videos?|zips?|documents?)\b/i.test(input))throw Error('Unexpected search')
      const numbers=s=>s.match(/\d+(?:\.\d+)?/g)?.join(',')||''
      if(numbers(input)!==numbers(step.filter))throw Error('Check size')
      lines.push('Search '+step.folder+' for '+(step.extensions.join(', ')||'all files')+' '+step.filter)
    }else throw Error('Unknown action')
    steps.push(step)
  }
  return {steps,summary:lines.map((s,i)=>(i+1)+'. '+s.trim()).join('\n')}
}
async function propose(goal,engine,signal,generate=infer){
  const timeout=AbortSignal.timeout(30000)
  const job=AbortSignal.any([signal,timeout])
  try{
    job.throwIfAborted()
    const raw=await generate(engine,[{role:'system',content:system},{role:'user',content:goal}],job)
    job.throwIfAborted()
    return validate(goal,raw)
  }catch{
    signal.throwIfAborted()
    return {error:(timeout.aborted?'Local planning timed out.':'I couldn’t verify a plan for this request.')+' No steps ran. '+help}
  }
}
module.exports={validate,propose}

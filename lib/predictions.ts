import { rankedMatches, type PromptContext, type PromptExample, type Match } from './prompt-history'

// Synchronous and bounded. Never read the transcript or send keystrokes to a provider.
const prompts = [
  'How do I get started with ', 'How do I learn Python?', 'How do I write a professional email?',
  'How can I improve ', 'How can I prepare for an interview?', 'How does machine learning work?',
  'What is the difference between ', 'What is the weather in ', 'What is artificial intelligence?',
  'What are the best ways to ', 'What are the pros and cons of ', 'What should I know about ',
  'What’s the weather in ', "What's the weather in ", 'What do you remember about me?',
  'Why is the sky blue?', 'Why does ', 'When should I use ', 'Where can I find ',
  'Write a professional email about ', 'Write a short story about ', 'Write a Python script to ',
  'Write a cover letter for ', 'Write a message to ', 'Write code for ', 'Write an essay on ',
  'Explain how ', 'Explain the difference between ', 'Explain this in simple terms',
  'Explain this code step by step', 'Explain quantum computing in simple terms',
  'Help me write ', 'Help me plan ', 'Help me debug this code', 'Help me understand ',
  'Can you explain ', 'Can you help me with ', 'Can you summarize ', 'Could you please ',
  'Create a study plan for ', 'Create a checklist for ', 'Create a presentation about ',
  'Tell me about ', 'Tell me a joke', 'Give me ideas for ', 'Give me examples of ',
  'Summarize this in five bullet points', 'Summarize the key points of ', 'Summarize this document',
  'Translate this into English', 'Translate this into Hindi', 'Rewrite this more clearly',
  'Make this sound more professional', 'Make a list of ', 'Make a plan for ',
  'Compare the benefits of ', 'Compare these options in a table', 'Find the main differences between ',
  'Plan a trip to ', 'Plan my week', 'Brainstorm ideas for ', 'Quiz me on ',
  'Draft an email to ', 'Draft a reply to ', 'Check my grammar', 'Check the weather in ',
  'Generate a list of ', 'Generate ideas for ', 'Review this code for bugs',
  'Search online for ', 'Search the web for ', 'Weather in ', 'Latest news about ', 'News about ',
  'Open Chrome and search for ', 'Open Brave and search for ', 'Open Firefox and search for ',
  'I want to learn ', 'I need help with ', 'I am trying to ', 'Please explain ', 'Please summarize '
]
const search = ['Weather in ', 'Weather today in ', 'What is the weather in ', 'What’s the weather in ',
  "What's the weather in ", 'Today’s weather in ', 'Temperature in ', 'Forecast for ', 'News about ',
  'Latest news about ', 'News about technology', 'News about artificial intelligence',
  'Artificial intelligence', 'Machine learning', 'Climate change', 'Solar system', 'World history']
const continuations = [
  'in simple terms', 'in detail', 'in English', 'in Hindi', 'in Python', 'in JavaScript',
  'step by step', 'with examples', 'with a practical example', 'with a short summary',
  'for beginners', 'for a job interview', 'as a table', 'as a checklist', 'as bullet points',
  'how to ', 'the difference between ', 'the best way to ', 'the advantages and disadvantages of ',
  'a professional email', 'a short story', 'a detailed plan', 'a list of ', 'a summary of ',
  'machine learning', 'artificial intelligence', 'web development', 'data structures and algorithms'
]
const words = Array.from(new Set([...prompts,...continuations,...search].flatMap(p=>p.match(/[a-z]{5,}/gi)||[])))
export type Prediction = {text:string;recent:boolean;label?:Match['label']}
export function predict(raw:string, online:boolean, history:PromptExample[]=[],context:PromptContext={}):Prediction[]{
  if(raw.length>160 || /[\r\n@<>]|https?:|\b(?:password|secret|token|otp|pin)\b/i.test(raw))return []
  const prefix=raw.trimStart().replace(/ +/g,' ')
  const input=prefix.toLowerCase()
  if(input.trim().length<2)return []
  const found=new Map<string,Prediction>()
  function add(text:string,label?:Match['label']){
    const key=text.toLowerCase()
    if(found.size<4 && key.startsWith(input) && key.trimEnd()!==input.trimEnd() && !found.has(key)){
      found.set(key,{text:raw+text.slice(prefix.length),recent:!!label,label})
    }
  }
  if(!online)for(const match of rankedMatches(input,history,context))add(match.text,match.label)
  for(const phrase of online?search:prompts)add(phrase)
  if(found.size<4){
    const parts=input.split(' ')
    const last=parts.at(-1)!
    if(!online && parts.length>1){
      for(let n=Math.min(parts.length-1,5);n>0;n--){
        const suffix=parts.slice(-n).join(' ')
        if(suffix.length<2)continue
        for(const phrase of continuations)if(phrase.toLowerCase().startsWith(suffix))add(input.slice(0,-suffix.length)+phrase)
      }
    }
    if(last.length>=3)for(const word of words)add(input.slice(0,-last.length)+word)
  }
  return [...found.values()]
}

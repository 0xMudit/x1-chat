// Suggestions are computed on-device and are always inserted as editable drafts.
export function nextQuestions(text:string) {
  if(/^(?:⚠|Search cancelled|No results)/.test(text)||text.trim().length<18)return []
  if(/\[D\d+|p\. \d+/.test(text))return ['Compare the key findings across the documents.', 'Which claims need stronger evidence?', 'List the supporting page references.']
  if(/https?:\/\//.test(text))return ['Which sources agree with each other?', 'What should I verify first?', 'Make a study guide from these findings.']
  if(/~~~|\x60\x60\x60|\b(?:function|code|debug|typescript|python)\b/i.test(text))return ['Show a minimal working example.', 'Write tests for the edge cases.', 'How can I make this faster?']
  if(/\b(?:plan|step|schedule|deadline|week)\b/i.test(text))return ['Turn this into a checklist.', 'What could go wrong?', 'What should I do first?']
  if(/\b(?:quiz|flashcards?|lesson|study)\b/i.test(text))return ['Quiz me one question at a time.', 'Make five flashcards.', 'Explain the hardest part with an example.']
  return ['Explain it more simply.', 'Give me a real-world example.', 'What are the trade-offs?']
}

export function profileResearch(parts:{title:string;body:string}[]) {
  const sources=parts.filter(p=>p.body.trim())
  if(!sources.length)throw Error('No sources')
  const rows=sources.map(s=>'### '+s.title+'\n\n'+s.body)
  return ['## Research brief',sources.length===parts.length
    ?'Reference passages, scholarly records and headlines are listed separately. Check the linked originals.'
    :'Partial results. Some sources were unavailable or had no matches.',...rows].join('\n\n')
}

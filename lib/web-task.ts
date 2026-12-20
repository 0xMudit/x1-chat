// Only explicit web requests should be routed to the desktop browser.
export function isBrowserRequest(value:string){
  const s=value.trim().replace(/^(?:hey[ ,]+)?yuri[, ]+/i,'').replace(/^(?:please |can you |could you )/i,'')
  return /^(?:(?:run (?:a )?)?(?:browser task|web task|continue browser|continue web task|close task browser|close browser task)\b|(?:(?:open|launch|use|using|in|on|start) )?(?:mozilla |google )?(?:brave|chrome|firefox)\b|(?:go to|open|visit|navigate to|browse to|load|search|google) )/i.test(s)
}

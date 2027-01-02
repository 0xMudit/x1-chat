// Direct lookups over explicit fields in the current prompt only. Never read
// other chats, memory, system messages, quoted documents or tool output.
export function statedFact(prompt: string): string | undefined {
  if (prompt.length > 2000) return
  const parts = prompt.trim().split(/(?:\.\s+|[\r\n;]+)/).map(s => s.trim()).filter(Boolean)
  if (parts.length < 2 || parts.length > 12) return
  const question = /^(?:what is|what's|who is)\s+(?:the\s+)?([\p{L}\p{N} _'-]{1,100})\??$/iu.exec(parts.pop()!)
  if (!question) return

  const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
  const wanted = normalize(question[1])
  const matches: string[] = []
  for (const line of parts) {
    const field = /^(?:the\s+)?([\p{L}\p{N} _'-]{1,100}?)(?:\s+is\s+|\s*[:=]\s*)([\p{L}\p{N}][\p{L}\p{N} _'-]{0,79})\.?$/iu.exec(line)
    if (!field || /\b(?:not|unknown|maybe|possibly|either|or|if|but|instead|unless)\b/i.test(field[2])) return
    const name = normalize(field[1])
    if (wanted === name || wanted === name.split(/ (?:for|of) /)[0]) matches.push(field[2].trim())
  }
  if (matches.length === 1) return matches[0]
  if (matches.length > 1) return 'More than one entry matches. Which one do you mean?'
}

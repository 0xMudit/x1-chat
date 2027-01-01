// A small, closed grammar. Never evaluate text as program code or consume part
// of a longer request (e.g. a word problem, conversion or a code example).
const small = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')

function integer(text: string) {
  if (/^[+-]?\d{1,15}$/.test(text)) return BigInt(text)
  if (small.includes(text)) return BigInt(small.indexOf(text))
  const parts = text.split(/[- ]/)
  const t = tens.indexOf(parts[0])
  if (t < 0 || parts.length > 2) return
  const unit = parts.length === 1 ? 0 : small.indexOf(parts[1])
  if (unit < 0 || unit > 9) return
  return BigInt((t + 2) * 10 + unit)
}

export function calculate(prompt: string): string | undefined {
  if (prompt.length > 500) return
  const input = prompt.trim().toLowerCase().replace(/\s+/g, ' ')
  const format = input.match(/(?:[?.!,]?\s+)(?:as (?:one|a single) sentence|in one sentence|(?:answer|reply)(?: with)? (?:in one word|only the number|just the number))(?:\. use at most (?:\d+|[a-z]+) words)?[.!]?$/)
  const digitsOnly = format && !format[0].includes('sentence')
  const expr = input.slice(0, format?.index ?? input.length)
    .replace(/[?!.=]$/, '').trim().replace(/^(?:please )?(?:what is |what's |give(?: me)? |calculate |compute |find )?(?:the )?/, '')
  const pair = /^(sum|product|difference|quotient) of (.+?) and (.+)$/.exec(expr)
  // Match number words separately to avoid treating twenty-one as subtraction.
  const binary = /^(.+?) (plus|minus|times|multiplied by|divided by) (.+)$/.exec(expr)
    ?? /^([+-]?\d+)\s*([+\-*/×÷])\s*([+-]?\d+)$/.exec(expr)
  if (!pair && !binary) return
  const a = integer(pair ? pair[2] : binary![1])
  const b = integer(pair ? pair[3] : binary![3])
  if (a === undefined || b === undefined) return
  const op = pair ? pair[1] : binary![2]
  let value: bigint, symbol: string
  switch (op) {
    case 'sum': case 'plus': case '+': value = a + b; symbol = '+'; break
    case 'difference': case 'minus': case '-': value = a - b; symbol = '−'; break
    case 'product': case 'times': case 'multiplied by': case '×': case '*': value = a * b; symbol = '×'; break
    default:
      if (b === BigInt(0)) return 'Division by zero is undefined.'
      if (a % b !== BigInt(0)) return digitsOnly ? a + '/' + b : a + ' ÷ ' + b + ' = ' + a + '/' + b
      value = a / b; symbol = '÷'
  }
  if (digitsOnly) return String(value)
  if (format) return 'The answer is ' + value + '.'
  return [a, symbol, b, '=', value].join(' ')
}

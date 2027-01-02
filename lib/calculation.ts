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

// Normalize the sign and reduce the fraction. Do not round recurring answers.
function quotient(top: bigint, bottom: bigint): string {
  const zero = BigInt(0), ten = BigInt(10)
  const sign = (top < zero) !== (bottom < zero) ? '-' : ''
  let n = top < zero ? -top : top
  let d = bottom < zero ? -bottom : bottom
  let x = n, y = d
  while (y !== zero) [x, y] = [y, x % y]
  n /= x
  d /= x
  const whole = n / d
  let rest = n % d
  if (!rest) return n === zero ? '0' : sign + whole
  let digits = ''
  while (rest && digits.length < 24) {
    rest *= ten
    digits += String(rest / d)
    rest %= d
  }
  return rest ? sign + n + '/' + d : sign + whole + '.' + digits
}

function operand(text: string, allowDecimals: boolean) {
  const whole = integer(text)
  if (whole !== undefined) return {units: whole, scale: BigInt(1)}
  if (!allowDecimals || !/^[+-]?\d{1,15}\.\d{1,12}$/.test(text)) return
  return {
    units: BigInt(text.replace('.', '')),
    scale: BigInt('1' + '0'.repeat(text.split('.')[1].length)),
  }
}

export function calculate(prompt: string, allowDecimals = false): string | undefined {
  if (prompt.length > 500) return
  const input = prompt.trim().toLowerCase().replace(/\s+/g, ' ')
  const format = input.match(/(?:[?.!,]?\s+)(?:as (?:one|a single) sentence|in one sentence|(?:answer|reply)(?: with)? (?:in one word|only the number|just the number))(?:\. use at most (?:\d+|[a-z]+) words)?[.!]?$/)
  const digitsOnly = format && !format[0].includes('sentence')
  const expr = input.slice(0, format?.index ?? input.length)
    .replace(/[?.=]$/, '').trim().replace(/^(?:please )?(?:what is |what's |give(?: me)? |calculate |compute |find )?(?:the )?/, '')
  const pair = /^(sum|product|difference|quotient) of (.+?) and (.+)$/.exec(expr)
  // Match number words separately to avoid treating twenty-one as subtraction.
  const binary = /^(.+?) (plus|minus|times|multiplied by|divided by) (.+)$/.exec(expr)
    ?? /^([+-]?\d+(?:\.\d+)?)\s*([+\-*/×÷])\s*([+-]?\d+(?:\.\d+)?)$/.exec(expr)
  if (!pair && !binary) return
  const left = operand(pair ? pair[2] : binary![1], allowDecimals)
  const right = operand(pair ? pair[3] : binary![3], allowDecimals)
  if (!left || !right) return
  const a = left.units * right.scale
  const b = right.units * left.scale
  const scale = left.scale * right.scale
  const op = pair ? pair[1] : binary![2]
  let value: string, symbol: string
  switch (op) {
    case 'sum': case 'plus': case '+': value = quotient(a + b, scale); symbol = '+'; break
    case 'difference': case 'minus': case '-': value = quotient(a - b, scale); symbol = '−'; break
    case 'product': case 'times': case 'multiplied by': case '×': case '*': value = quotient(a * b, scale * scale); symbol = '×'; break
    default:
      if (b === BigInt(0)) return 'Division by zero is undefined.'
      value = quotient(a, b); symbol = '÷'
  }
  if (digitsOnly) return String(value)
  if (format) return 'The answer is ' + value + '.'
  return [quotient(a,scale), symbol, quotient(b,scale), '=', value].join(' ')
}

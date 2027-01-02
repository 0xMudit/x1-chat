import {it, expect} from 'vitest'
import {calculate} from './calculation'

it.each([
 ['6/8 as one sentence','The answer is 0.75.'],
 ['2/6','2 ÷ 6 = 1/3'],
 ['12/8','12 ÷ 8 = 1.5'],
 ['9 ÷ -6','9 ÷ -6 = -1.5'],
 ['0 / -5','0 ÷ -5 = 0'],
 ['0.10+0.2','0.1 + 0.2 = 0.3'],
 ['1.1 * 2.01','1.1 × 2.01 = 2.211'],
 ['What is 5.5 plus 2.3?','5.5 + 2.3 = 7.8'],
 ['-2.4/0.0','Division by zero is undefined.'],
 ['2+3!',undefined],
 ['12.5 plus 1% tax',undefined],
])('does exact arithmetic without dropping trailing operators (%s)', (input,expected)=>{
 expect(calculate(input,true)).toBe(expected)
})

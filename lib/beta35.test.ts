import {expect,it} from 'vitest'
import {calculate} from './calculation'
import {citedEvidence,passages} from './studio'
import gpu from '../desktop/acceleration.cjs'

it.each([
 ['Give the sum of three and four as one sentence. Use at most ten words.', 'The answer is 7.'],
 ['What is 8 plus 6? Reply with only the number.', '14'],
 ['What is 3 plus 4? Answer in one word.', '7'],
 ['Compute twenty-one times four', '21 × 4 = 84'],
 ['999999999999999 * 1000', '999999999999999 × 1000 = 999999999999999000'],
 ['Calculate -42/6', '-42 ÷ 6 = -7'],
 ['12/0','Division by zero is undefined.'],
 ['the difference of 4 and 12','4 − 12 = -8'],
])('computes %s', (prompt,value)=>expect(calculate(prompt)).toBe(value))

it.each(['2027-01-01', 'What is 3 plus 4 times eight?', 'Write code for 7+2','1+2; alert(1)','3+','2 + 4 apples','-','1.5 + 3'])('does not partially evaluate %s', prompt=>expect(calculate(prompt)).toBeUndefined())

const fixtures = [
 {name:'proof.txt',path:'proof.txt',pages:['The reference code for project Cedar is Amber.']},
 {name:'proof.docx',path:'proof.docx',pages:['The violet suitcase has four wheels. Its color is violet.']},
 {name:'other.pdf',path:'other.pdf',pages:['Urbanization in Cedarwood.']}
]
it.each([
 ['What is the reference code for project Cedar?', 'Amber'],
 ['How many wheels does the suitcase have?', 'four'],
 ['What color is the suitcase?', 'violet'],
 ['What color is the violet suitcase in the test document?', 'violet']
])('returns actual source text for %s',(query,fact)=>{
 const hits=passages(fixtures,query)
 const text=citedEvidence(hits,query)
 expect(text).toContain(fact)
 expect(text.endsWith('[1]')).toBe(true)
 expect(hits[0].text).toContain(text.split(' [1]')[0])
})
it('does not quote weak matches as answers',()=>{
 const query='What is the suitcase price?'
 expect(citedEvidence(passages(fixtures,query),query)).toBe('')
 expect(passages(fixtures,'Cedar')).toHaveLength(1)
})
it('skips the affected driver without disabling other GPUs or driver revisions',()=>{
 const cards=gpu.devices('Vulkan0: AMD Radeon(TM) Vega 8 Graphics (4837 MiB, 4595 MiB free)\nVulkan1: Second GPU (4096 MiB, 3000 MiB free)')
 const adapter={Name:cards[0].name,DriverVersion:'27.20.11044.5003'}
 const checked=gpu.compatibility(cards,[adapter])
 expect(gpu.choose(checked,'Vulkan0',1e9)).toBeUndefined()
 expect(gpu.choose(checked,'auto',1e9)).toBe('Vulkan1')
 expect(gpu.choose(checked.slice(0,1),'auto',1e9)).toBeUndefined()
 expect(gpu.choose(gpu.compatibility(cards,[{...adapter,DriverVersion:'new'}]),'auto',1e9)).toBe('Vulkan0')
})

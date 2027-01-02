import { expect, it } from 'vitest'
import { statedFact } from './stated-fact'

it.each([
  ['The reference code for project Cedar is Amber. What is the reference code?', 'Amber'],
  ['Owner: Aya Lin\nTicket: R-901\nWho is the owner?', 'Aya Lin'],
  ['Project number = 0042; What is the project number?', '0042'],
  ['Team of Ava is Alpha. Team of Finn is Beta. What is the team of Finn?', 'Beta'],
  ['The project is Mercury. What is the date?', undefined],
  ['What is the reference code?', undefined],
  ['The colour is not blue. What is the colour?', undefined],
  ['Owner: Dee. Who is the owner? Translate to Spanish.', undefined],
  ['Explain my code. What is the code?', undefined],
  ['The total is 9.5. What is the total?', undefined],
  ['What is 2 plus 2?', undefined],
])('limits direct lookups to explicit, matching fields (%s)',(input,answer)=>{
  expect(statedFact(input)).toBe(answer)
})

it('asks for clarification on ambiguous entries',()=>{
  expect(statedFact('Owner for A is Lin. Owner for B is Kim. Who is the owner?')).toContain('Which one')
})

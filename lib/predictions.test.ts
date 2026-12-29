import {it,expect} from 'vitest'
import {predict} from './predictions'

const recent=[{chat:'one',uses:1,text:'How do bees find flowers?'}]

it('preserves exactly what was typed while suggesting complete prompts and endings',()=>{
  expect(predict('  WrItE a ',false)[0].text).toBe('  WrItE a professional email about ')
  expect(predict('Teach me SQL for beg',false)[0].text).toBe('Teach me SQL for beginners')
  expect(predict('wea',true)[0].text).toBe('weather in ')
  expect(predict('How',false).length).toBeLessThanOrEqual(4)
})
it('prioritizes saved questions and deduplicates matches',()=>{
  expect(predict('How do',false,[...recent,...recent]).filter(x=>x.recent)).toEqual([{text:recent[0].text,recent:true,label:'Frequent'}])
  expect(predict('How do',true,recent).some(x=>x.recent)).toBe(false)
})
it('excludes sensitive entries, private chats, profile details and incomplete mentions',()=>{
  const invalid=[{...recent[0],chat:'temp-a'},{...recent[0],text:'My name is Sam'},
    {...recent[0],text:'How do I change my password?'}]
  expect(predict('how',false,invalid).some(x=>x.recent)).toBe(false)
  for(const text of ['a','\nHow','@ex','email @how','password how','How do bees find flowers?'])
    expect(predict(text,false,recent)).toEqual([])
})

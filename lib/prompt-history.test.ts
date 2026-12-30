import {expect,it} from 'vitest'
import {learnPrompt, HISTORY_LIMIT, type PromptExample} from './prompt-history'
import {predict} from './predictions'
import {defaults,forget,recordPrompt,useDesk} from './workspace'

it('ranks repeated prompts, preserves casing in drafts and reuses phrases',()=>{
  let history=learnPrompt([], 'old', 'Explain TypeScript step by step')
  history=learnPrompt(history, 'old', 'Explain TypeScript step by step')
  history=learnPrompt(history, 'recent', 'Explain geometry')
  expect(history).toHaveLength(2)
  expect(predict('ExPl',false,history)[0]).toMatchObject({text:'ExPlain TypeScript step by step',label:'Frequent'})
  expect(predict('Teach me SQL step b',false,history)[0]).toMatchObject({text:'Teach me SQL step by step', label:'Phrase'})
  expect(predict('Explain',false,history,{chat:'recent'})[0].label).toBe('In this chat')
  expect(predict('Explain',false,history,{chat:'temp-here'}).some(p=>p.recent)).toBe(false)
})
it('isolates named categories and drops the oldest entries',()=>{
  let history:PromptExample[]=[]
  for(let i=0;i<55;i++)history=learnPrompt(history,String(i),'Study topic '+i)
  expect(history).toHaveLength(HISTORY_LIMIT)
  expect(history.at(-1)?.chat).toBe('15')
  const folders={'54':'Music','52':'Study'}
  const results=predict('Study to',false,history,{category:'Study',folders})
  expect(results[0]).toMatchObject({text:'Study topic 52',label:'In category'})
  expect(results.some(p=>p.text.endsWith('54'))).toBe(false)
})
it('skips private inputs and respects settings and deletion',()=>{
  for(const raw of ['@Notion find cards','My name is Alice','Describe my OTP 4321','use https://host.com','12345678','Hello\nworld','Send to Discord: hello','Email alex@example.org'])expect(learnPrompt([], 'one',raw)).toEqual([])
  const sample='Compare two solar systems'
  expect(learnPrompt([], 'temp-one',sample)).toEqual([])
  try{
    for(const option of ['suggestions','memoryOn','learnSuggestions']){
      useDesk.setState({...defaults,[option]:false})
      recordPrompt('one',sample)
      expect(useDesk.getState().promptHistory).toHaveLength(0)
    }
    useDesk.setState(defaults)
    recordPrompt('one',sample)
    recordPrompt('two',sample)
    forget('one')
    expect(useDesk.getState().promptHistory.map(p=>p.chat)).toEqual(['two'])
  }finally{useDesk.setState(defaults)}
})

import {expect,it} from 'vitest'
import {mentionAt,suggestions} from './usePlugins'

it('offers suggestions only at a standalone mention and replaces the whole token',()=>{
  expect(mentionAt('@',1)).toEqual({start:0,end:1,filter:''})
  expect(mentionAt('Ask @Learn for examples',7)).toEqual({start:4,end:10,filter:'le'})
  expect(mentionAt('Email me@example.org',12)).toBeNull()
  expect(mentionAt('@Learn ',7)).toBeNull()
  expect(mentionAt('line\n@My-Repo',13)).toEqual({start:5,end:13,filter:'my-repo'})
})

it('suggests Napolean ahead of enabled plugins without a network connection',()=>{
  const notion={service:'Notion',host:'notion.test'}
  expect(suggestions([],'',true)[0].service).toBe('Napolean')
  expect(suggestions([notion],'n',true).map(p=>p.service)).toEqual(['Napolean','Notion'])
  expect(suggestions([notion],'no',true)).toEqual([notion])
  expect(suggestions([notion],'',false)).toEqual([notion])
})

it('keeps the complete built-in mention available with no connections and no duplicate names',()=>{
  for(const text of ['@Napolean','@NAPOLEAN','  @napolean','@Napoleon']){
    const token=mentionAt(text,text.length)!
    expect(suggestions([],token.filter,true).map(p=>p.service)).toEqual(['Napolean'])
    expect(suggestions([{service:'Napolean',host:'example.org'}],token.filter,true)).toHaveLength(1)
  }
  expect(suggestions([{service:'Napoleon',host:'example.org'}],'nap',false)).toEqual([])
  expect(suggestions([{service:'Test',host:'example.org',enabled:false}],'',true)).toHaveLength(1)
})

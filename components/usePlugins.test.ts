import {expect,it} from 'vitest'
import {mentionAt} from './usePlugins'
import {commands,pluginRequest} from '../lib/commands'
import {builtins} from '../lib/skills'

it('opens only for a leading slash and completes the entire token',()=>{
  expect(mentionAt('/',1)).toEqual({start:0,end:1,filter:''})
  expect(mentionAt('  /Learn task',5)).toEqual({start:2,end:8,filter:'le'})
  for(const text of ['@Napolean','Email me@example.org','/learn ','hello /notion','https://site/','/usr/bin'])expect(mentionAt(text,text.length)).toBeNull()
})

it('finds the built-in assistant even without plugins and accepts both spellings',()=>{
  for(const text of ['/napolean','/NAPOLEAN','  /napolean','/napoleon']){
    const token=mentionAt(text,text.length)!
    expect(commands([],[],true,true,token.filter).map(p=>p.id)).toEqual(['napolean'])
  }
  expect(commands([],[],false,false,'napolean')).toHaveLength(0)
})

it('lists skills, commands and enabled connections with unambiguous names',()=>{
  const plugins=['Notion','Napolean','api','code-review','my-test','NOTION'].map(service=>({service,host:'example.test'}))
  const custom={...builtins[0],id:'my-test',name:'Quick demo',group:'Mine'}
  const all=commands([...plugins,{service:'Other',host:'test',enabled:false}],[custom],true,true,'')
  const ids=all.map(c=>c.id)
  expect(ids[0]).toBe('napolean')
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids).not.toContain('other')
  expect(ids).toEqual(expect.arrayContaining(['plugin:napolean','plugin:api','plugin:my-test','plugin:code-review','notion','cmd','api','local','research','my-test',...builtins.map(s=>s.id)]))
  expect(commands(plugins,[custom],true,true,'quick demo')[0].id).toBe('my-test')
  for(const item of all)expect(!!pluginRequest('/'+item.id+' test')).toBe(item.kind==='Plugin')
  for(const raw of ['@Notion query','/usr/bin','example.org/test','/napoleon open Paint','See /notion'])expect(pluginRequest(raw)).toBeUndefined()
})

import {expect,it} from 'vitest'
import {pluginResult} from './plugin-results'
const stored=(text:string)=>'Notion returned a result.\n\n~~~text\n'+text+'\n~~~'
const hit={title:'Launch',url:'https://www.notion.so/demo',highlight:'This **is** a task.',id:'abc'}

it('reads saved, quoted, structured and truncated Notion output',()=>{
  expect(pluginResult(stored(JSON.stringify(hit.highlight)))?.rows).toEqual([{body:hit.highlight}])
  const raw=JSON.stringify({results:[hit,hit]})
  const expected={title:hit.title,url:hit.url,body:hit.highlight}
  expect(pluginResult(stored(raw))?.rows).toEqual([expected,expected])
  expect(pluginResult(stored(raw.slice(0,-40)))?.rows[0]).toEqual(expected)
  expect(pluginResult(stored('{"results":[]}'))?.rows[0].body).toMatch(/No matching/)
  expect(pluginResult(stored('{"text":"hello"}\n{"text":"world"}'))?.rows).toEqual([{body:'hello'},{body:'world'}])
})
it('formats direct search links, ignores unsafe destinations and leaves normal code alone',()=>{
  expect(pluginResult(stored('Launch — https://example.org/page'))?.rows[0].url).toBe('https://example.org/page')
  for(const url of ['file:///a','javascript:alert(1)','data:text/plain,a','https://user:pass@example.org/'])
    expect(pluginResult(stored(JSON.stringify({...hit,url})))?.rows[0].url).toBeUndefined()
  expect(pluginResult('~~~text\nhello\n~~~')).toBeUndefined()
  expect(pluginResult(stored('hello')+' after')).toBeUndefined()
})

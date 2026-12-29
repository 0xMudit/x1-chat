import { afterEach, expect, it, vi } from 'vitest'
import { defaults, forget, nextQuote, useDesk } from './workspace'
import { learn, memoryContext, recall, remember } from './memory'
import { localHistory, lookupRequest } from './online'
import quotes from './quotes.json'
import { POST } from '@/app/api/lookup/route'

afterEach(()=>{
  useDesk.setState(defaults,true)
  vi.unstubAllGlobals()
})

it('advances through 1,000 unique offline quotes and restarts',()=>{
  const seen=new Set<string>()
  let i=-1
  for(let n=0;n<1000;n++){
    i=nextQuote(i)
    seen.add(quotes[i])
  }
  expect(i).toBe(999)
  expect(quotes.length).toBe(1000)
  expect(seen.size).toBe(1000)
  expect(nextQuote(i)).toBe(0)
})

it('remembers corrections across chats and removes the source when deleted',()=>{
  remember('a','My name is Jay.')
  remember('a','Call me Mira')
  remember('a','I prefer short answers.')
  remember('a','How do I grow roses?')
  const context=memoryContext('b','Watering roses',800)
  expect(context).toContain('Address the user as Mira.')
  expect(context).not.toContain('Call me Mira')
  expect(recall('b','What is my name?')).toBe('Your name is Mira.')
  expect(context).not.toContain('Jay')
  expect(context).toContain('short answers')
  expect(context).toContain('roses')
  expect(memoryContext('b','Clouds',800)).not.toContain('roses')
  expect(recall('b','What did I ask earlier?')).toContain('roses')
  forget('a')
  expect(memoryContext('b','Watering roses',800)).toBe('')
})

it('excludes temporary chats, private values, long documents and paused memory',()=>{
  remember('a','Remember my password is example')
  remember('a','My name is Bob\nDocument')
  remember('temp-x','My name is Bob')
  expect(useDesk.getState().memories).toHaveLength(0)
  remember('a','I live in Jabalpur')
  expect(memoryContext('temp-x','City',800)).toBe('')
  expect(recall('temp-x','What do you know about me?')).toBeUndefined()
  useDesk.setState({memoryOn:false})
  remember('a','My name is Bob')
  expect(useDesk.getState().memories).toHaveLength(1)
  expect(memoryContext('a','City',800)).toBe('')
})

it('limits recent questions to eight',()=>{
  let items=learn('Call me Mira','first',[])
  for(let i=0;i<16;i++)items=learn('How do I test step '+i+'?', 'saved',items)
  expect(items.filter(m=>m.key==='Question')).toHaveLength(8)
  expect(items.at(-1)?.text).toBe('Call me Mira')
})

it('keeps online results out of unrelated turns and bounds immediate follow-ups',()=>{
  const user = (content:string)=>({role:'user' as const,content})
  const pair = [user('Search online: rivers'),{role:'assistant' as const,content:'[source](https://example.org/) '+'x'.repeat(800)}]
  const history = localHistory([...pair,...pair,user('Tell me more')])
  expect(history).toHaveLength(3)
  expect(history[1].content.length).toBeLessThan(500)
  expect(history[1].content).not.toContain('example.org')
})

it('detects weather and explicit searches without redirecting ordinary chat or tools',()=>{
  for(const text of ["what is today's weather in jbp","What's the weather like in JBP today?",'Weather in Jabalpur','Search online: weather in jbp'])
    expect(lookupRequest(text)).toEqual({kind:'weather',query:'Jabalpur'})
  expect(lookupRequest('Search online: photosynthesis')).toEqual({kind:'reference',query:'photosynthesis'})
  expect(lookupRequest('Search online for space news')?.kind).toBe('news')
  for(const text of ['Explain weather patterns','Weather is good today','Weather station','What is weather forecasting?','Open Brave and search Paris','@Notion weather','Weather in Delhi tomorrow','weather in London and send my notes'])
    expect(lookupRequest(text)).toBeUndefined()
})

function request(query:string,origin='http://localhost'){
  return new Request('http://localhost/api/lookup',{method:'POST',headers:{
    origin,host:'localhost','Content-Type':'application/json'
  },body:JSON.stringify({kind:'weather',query})})
}

it('sends only the city and forecast parameters and cites weather data',async()=>{
  const get=vi.fn()
    .mockResolvedValueOnce(Response.json({results:[{name:'Jabalpur',country:'India',latitude:23.1,longitude:79.9}]}))
    .mockResolvedValueOnce(Response.json({current:{temperature_2m:20,weather_code:2,relative_humidity_2m:55,time:'2026-12-29T12:00'},
      daily:{temperature_2m_min:[14],temperature_2m_max:[23],precipitation_probability_max:[0]}}))
  vi.stubGlobal('fetch',get)
  const {answer}=await (await POST(request('Jabalpur'))).json()
  for(const phrase of ['Jabalpur, India','20°C','partly cloudy','0%','Open-Meteo','12:00'])expect(answer).toContain(phrase)
  expect(new URL(get.mock.calls[0][0]).searchParams.get('name')).toBe('Jabalpur')
  expect(new URL(get.mock.calls[1][0]).hostname).toBe('api.open-meteo.com')
})

it('stops cross-origin requests and fails closed when live data is unavailable',async()=>{
  const get=vi.fn().mockRejectedValue(Error('offline'))
  vi.stubGlobal('fetch',get)
  expect((await POST(request('Rome','https://other.invalid'))).status).toBe(403)
  expect((await POST(request('x'.repeat(241)))).status).toBe(400)
  expect(get).not.toHaveBeenCalled()
  expect((await POST(request('Rome'))).status).toBe(502)
})

import { escapeText, type Lookup } from '@/lib/online'

export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control':'no-store' }

function weatherCode(code: number) {
  if (code === 0) return 'clear'
  if (code === 1) return 'mostly clear'
  if (code === 2) return 'partly cloudy'
  if (code === 3) return 'overcast'
  if (code >= 95) return 'thunderstorms'
  if (code >= 85 || (code >= 71 && code <= 77)) return 'snow'
  if (code >= 61) return 'rain'
  if (code >= 51) return 'drizzle'
  if (code >= 45) return 'fog'
  return 'conditions unavailable'
}

async function search({kind,query}: Lookup, signal: AbortSignal) {
  async function get(address:string, params:Record<string,string>) {
    const url = address+'?'+new URLSearchParams(params)
    const response = await fetch(url, {signal, redirect:'error', cache:'no-store',
      headers:{'User-Agent':'X1ChatBeta/2.0 (https://github.com/0xMudit/x1-chat)'}})
    if (!response.ok) throw Error()
    return response
  }
  if (kind === 'weather') {
    const [name,...region] = query.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)
    if (!name) return {answer:'Which city would you like to check?'}
    type City = {name:string;admin1?:string;country?:string;country_code?:string;latitude:number;longitude:number}
    const matches: City[] = (await (await get('https://geocoding-api.open-meteo.com/v1/search',
      {name:query.split(',')[0].trim(),count:'10',language:'en'})).json()).results || []
    const city = matches.find(place=>region.every(part=>
      [place.admin1,place.country,place.country_code].some(label=>label?.toLowerCase()===part)))
    if (!city) return {answer:'I couldn’t find that city. Try the city followed by a comma and its country, such as Paris, France.'}
    if (!Number.isFinite(city.latitude) || !Number.isFinite(city.longitude)) throw Error()
    const forecast = await (await get('https://api.open-meteo.com/v1/forecast', {
      latitude:String(city.latitude), longitude:String(city.longitude), timezone:'auto', forecast_days:'1',
      current:'temperature_2m,weather_code,relative_humidity_2m',daily:'temperature_2m_min,temperature_2m_max,precipitation_probability_max'
    })).json()
    const {current:c,daily:d} = forecast
    const low=d.temperature_2m_min[0], high=d.temperature_2m_max[0], rain=d.precipitation_probability_max[0]
    if (![c.temperature_2m,c.weather_code,c.relative_humidity_2m,low,high].every(Number.isFinite) ||
        !/^\d{4}-\d{2}-\d{2}T\d\d:\d\d$/.test(c.time)) throw Error()
    const place = [city.name,city.admin1,city.country].filter((part): part is string=>typeof part==='string' && part.length>0).map(escapeText).join(', ')
    const chance = Number.isFinite(rain) ? ' · Peak chance of precipitation '+rain+'%' : ''
    return {answer:'**'+place+'** · '+c.time.replace('T',' ')+' local time\n\n**'+c.temperature_2m+'°C**, '+weatherCode(c.weather_code)+' · '+c.relative_humidity_2m+'% humidity\n\nToday’s range '+low+'°C to '+high+'°C'+chance+
      '\n\n[Open-Meteo](https://open-meteo.com/) · [GeoNames](https://www.geonames.org/)'}
  }
  if(kind==='papers'){
    const response=await get('https://api.crossref.org/works',{'query.bibliographic':query,rows:'5',select:'title,DOI,published,abstract'})
    const raw=await response.text()
    if(raw.length>500000)throw Error()
    const data=JSON.parse(raw)
    const seen=new Set<string>()
    const rows:string[]=[]
    for(const paper of data.message?.items||[]){
      const title=paper.title?.[0],doi=paper.DOI,year=paper.published?.['date-parts']?.[0]?.[0]
      if(typeof title!=='string'||typeof doi!=='string'||!/^10\.\d{4,9}\/[-._;/:a-z0-9]+$/i.test(doi)||seen.has(doi))continue
      seen.add(doi)
      const passage=typeof paper.abstract==='string'?paper.abstract.slice(0,5000).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,540):''
      rows.push('- ['+escapeText(title.slice(0,200))+'](https://doi.org/'+doi+')'+(Number.isInteger(year)?' · '+year:'')+(passage?'\n\n  Abstract excerpt · '+escapeText(passage):' · Citation only'))
    }
    return {answer:rows.join('\n')}
  }
  if (kind === 'news') {
    const feed = await (await get('https://news.google.com/rss/search',{q:query,hl:'en-IN',gl:'IN',ceid:'IN:en'})).text()
    if (feed.length > 1000000 || /<!DOCTYPE/i.test(feed)) throw Error()
    return {feed}
  }
  const results = await (await get('https://en.wikipedia.org/w/api.php', {
    action:'query',format:'json',formatversion:'2',generator:'search',gsrnamespace:'0',
    gsrsearch:query.replace(/^(?:what (?:is|are)|who (?:is|was)|tell me about) /i,''),gsrlimit:'3',
    prop:'extracts',exintro:'1',explaintext:'1',exchars:'490'
  })).json()
  type Page = {pageid:number;title:string;extract:string;index:number}
  const pages:Page[] = results.query?.pages || []
  const rows = pages.filter(p=>Number.isInteger(p.pageid)&&p.extract?.trim()).sort((a,b)=>a.index-b.index)
    .map(p=>'**['+escapeText(p.title)+'](https://en.wikipedia.org/?curid='+p.pageid+')**\n\n'+escapeText(p.extract.slice(0,500)))
  return {answer:rows.length ? rows.join('\n\n')+'\n\nWikipedia contributors · [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/)' :
    'No Wikipedia results found. Try different keywords or use @Brave for a wider web search.'}
}

export async function POST(req:Request) {
  const origin = req.headers.get('origin')
  if (!req.headers.get('content-type')?.startsWith('application/json') ||
      (origin && origin !== 'http://'+req.headers.get('host') && origin !== 'https://'+req.headers.get('host')))
    return new Response(null,{status:403})
  const data = await req.json().catch(()=>null)
  if (!['weather','reference','news','papers'].includes(data?.kind) || typeof data.query !== 'string' ||
      !data.query.trim() || data.query.length>240 || /[\r\n]/.test(data.query))
    return new Response(null,{status:400})
  try {
    const answer = await search(data, AbortSignal.any([req.signal,AbortSignal.timeout(12000)]))
    return Response.json(answer,{headers})
  } catch {
    return new Response(null,{status:502,headers})
  }
}

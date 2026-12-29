import { ArrowUpRight, Plug } from 'lucide-react'
import { pluginResult } from '@/lib/plugin-results'
import { MarkdownContent } from './MarkdownContent'

export function PluginResult({content}:{content:string}){
  const result=pluginResult(content)
  if(!result)return <MarkdownContent content={content}/>
  return <section className="plugin-results prose min-w-0 max-w-full [overflow-wrap:anywhere]" aria-label={result.service+' results'}>
    <div className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
      <Plug size={15} aria-hidden="true"/>{result.service}
    </div>
    <ul className="divide-y rounded-2xl border bg-secondary/25 px-4">
      {result.rows.map(({title,url,body},i)=><li key={i} className="min-w-0 py-3">
        {url ? <a className="group/link inline-flex max-w-full items-baseline gap-1.5 font-medium hover:underline"
          href={url} target="_blank" rel="noopener noreferrer" title={url}>
          <span className="min-w-0">{title||url}</span><ArrowUpRight size={15} className="shrink-0 text-primary"/>
        </a> : title && <div className="font-medium">{title}</div>}
        {url && title && <div className="text-xs text-muted-foreground">{new URL(url).hostname}</div>}
        {body && <MarkdownContent content={body} className={title||url?'mt-2':''}/>}
      </li>)}
    </ul>
  </section>
}


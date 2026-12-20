'use client'
import {useState,type ReactNode} from 'react'
import {ArrowUpRight,Lock,Shuffle} from 'lucide-react'
import {QuickArt,type ArtTone} from './QuickArt'

const starts:{title:string,tone:ArtTone,prompt:string}[]=[
  {title:'Explore an idea',tone:'amber',prompt:'Help me explore an idea. Ask me what I want to work on, then suggest three directions.'},
  {title:'Draft a message',tone:'violet',prompt:'Help me draft a clear, friendly message. Ask me who it is for and what it should say.'},
  {title:'Write code',tone:'mint',prompt:'Help me write code. Ask me about the project, language and expected behavior first.'},
  {title:'Quiz me',tone:'blue',prompt:'Give me a five-question quiz on a topic I choose. Ask one question at a time.'},
  {title:'Study a topic',tone:'blue',prompt:'Help me study a topic. Ask me what I want to learn and explain it with examples.'},
  {title:'Make a plan',tone:'amber',prompt:'Help me turn a goal into a practical plan. Ask me about the goal and timeline.'},
  {title:'Summarize text',tone:'violet',prompt:'Summarize the text I share into clear key points. Ask me to paste the text.'},
  {title:'Review code',tone:'mint',prompt:'Review the code I share for correctness and suggest useful tests.'},
]

export function HomeWorkspace({children}:{children:ReactNode}){
  const [offset,setOffset]=useState(0)
  function apply(prompt:string){
    window.dispatchEvent(new CustomEvent('x1-compose',{detail:prompt}))
  }
  return <div className="home-scroll">
    <section className="home-hero" aria-labelledby="welcome-title">
      <div className="home-hero-inner"><h1 id="welcome-title">What’s on <em>your mind?</em></h1></div>
    </section>
    <div className="home-content">
      {children}
      <section className="quick-starts" aria-labelledby="quick-start-heading">
        <div className="quick-start-heading">
          <h2 id="quick-start-heading">Quick starts</h2>
          <button type="button" onClick={()=>setOffset(v=>(v+4)%starts.length)} aria-label="Shuffle quick starts">
            <Shuffle size={16}/>Shuffle
          </button>
        </div>
        <div className="quick-start-grid">
          {starts.slice(offset,offset+4).map(({title,tone,prompt})=>
            <button type="button" key={title} className={'quick-card quick-'+tone} onClick={()=>apply(prompt)}>
              <QuickArt tone={tone}/>
              <span className="quick-card-title">{title}<ArrowUpRight size={16}/></span>
            </button>
          )}
        </div>
      </section>
      <p className="home-privacy"><Lock size={15} aria-hidden="true"/> Private on this device</p>
    </div>
  </div>
}

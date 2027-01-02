"use client";
import { useState } from "react";
import { BarChart3, BookOpenText, CalendarClock, Sunrise } from "lucide-react";
import s from "./StudioPreview.module.css";

const examples=[
 {name:"Preview",icon:BarChart3,title:"See the pattern.",body:"Turn a few rows of data into a live chart. In Studio, you can also draft Markdown documents and preview static HTML or React JSX."},
 {name:"Knowledge",icon:BookOpenText,title:"Find the source.",body:"Ask a question about your documents and see the original words with a page or paragraph reference. For web sources, use Research to build a report and print it to PDF."},
 {name:"Schedule",icon:CalendarClock,title:"Plan the next step.",body:"Keep X1 open to run reports on time. Reopen it to retry an interrupted draft, or run a report early without changing its next scheduled time."},
 {name:"Refined",icon:Sunrise,title:"Pick your light.",body:"Preview the four new Windows themes. In X1 Chat, open Settings to customize colors, spacing and reading width or schedule a light theme for the day."}
];
export default function StudioPreview(){
 const [index,pick]=useState(0);
 const [wed,change]=useState(42);
 const [theme,setTheme]=useState(0);
 const themes=[["Midnight","#181a20","#f7f5f0"],["Sunset","#221e1b","#fbeee1"],["Paper","#fcfaf6","#302821"],["OLED Black","#000000","#f3f3f3"]];
 const example=examples[index];
 return <section id="studio" className={s.section} aria-label="X1 Studio examples">
  <div>
   <div className="kicker">Windows Beta 37 · Studio</div>
   <h2>{example.title}</h2>
   <p>{example.body}</p>
   <div className={s.options}>{examples.map(({name,icon:Icon},i)=><button key={name} aria-pressed={index===i} onClick={()=>pick(i)}><Icon size={16}/>{name}</button>)}</div>
  </div>
  <div className={s.example} style={index===3?{background:themes[theme][1],color:themes[theme][2]}:undefined}>
   <small style={index===3&&theme===2?{color:"#963c15"}:undefined}>Interactive example · {example.name}</small>
   {index===0?<><h3>Focus minutes</h3>
     {[24,56,wed,72,38].map((n,i)=><div className={s.bar} key={i}><span>{['Mon','Tue','Wed','Thu','Fri'][i]}</span><i style={{width:n+'%'}}/><b>{n}</b></div>)}
     <label>Adjust Wednesday<input type="range" min={5} max={90} value={wed} onChange={e=>change(+e.target.value)}/></label></>
   :index===1?<><h3>When did the team finish the draft?</h3><p>“We split the morning into short blocks and completed the draft at 11:40.” [1]</p><details><summary>[1] Team notes.pdf · Page 3</summary><blockquote>“We split the morning into short blocks and completed the draft at 11:40. The design review starts after lunch.”</blockquote></details></>
   :index===3?<div style={{textAlign:"center",paddingBlock:24}}><Sunrise size={46} color={theme===2?"#af4519":"#ff9e69"} style={{margin:"auto"}}/><h3>What’s on your mind?</h3><div className={s.options} aria-label="Preview color themes" style={{justifyContent:"center"}}>{themes.map(([name],i)=><button key={name} onClick={()=>setTheme(i)} aria-pressed={theme===i}>{name}</button>)}</div></div>
   :<><h3>Friday review</h3><p>Prepare a short review of this week’s priorities and a checklist for next week.</p><details><summary>Weekly · Friday, 4 PM</summary><p>Saved locally in Studio. Open Schedule to read the latest report.</p></details></>}
  </div>
 </section>
}

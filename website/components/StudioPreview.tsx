"use client";
import { useState } from "react";
import { ChartColumn, BookOpenText, CalendarClock } from "lucide-react";
import s from "./StudioPreview.module.css";

const examples=[
 {name:"Preview",icon:ChartColumn,title:"See the pattern.",body:"Turn a few rows of data into a live chart. In Studio, you can also draft Markdown documents and preview static HTML or React JSX."},
 {name:"Knowledge",icon:BookOpenText,title:"Find the source.",body:"Index selected documents on your PC and trace an answer to the page or paragraph. For web sources, use Research to build a report and print it to PDF."},
 {name:"Schedule",icon:CalendarClock,title:"Plan the next step.",body:"Schedule local reminders, briefings and reports. Keep X1 open to run on time. Missed tasks run once when you return."}
];
export default function StudioPreview(){
 const [index,pick]=useState(0);
 const [wed,change]=useState(42);
 const example=examples[index];
 return <section id="studio" className={s.section} aria-label="X1 Studio examples">
  <div>
   <div className="kicker">Windows Beta 34 · Studio</div>
   <h2>{example.title}</h2>
   <p>{example.body}</p>
   <div className={s.options}>{examples.map(({name,icon:Icon},i)=><button key={name} aria-pressed={index===i} onClick={()=>pick(i)}><Icon size={16}/>{name}</button>)}</div>
  </div>
  <div className={s.example}>
   <small>Interactive example · {example.name}</small>
   {index===0?<><h3>Focus minutes</h3>
     {[24,56,wed,72,38].map((n,i)=><div className={s.bar} key={i}><span>{['Mon','Tue','Wed','Thu','Fri'][i]}</span><i style={{width:n+'%'}}/><b>{n}</b></div>)}
     <label>Adjust Wednesday<input type="range" min={5} max={90} value={wed} onChange={e=>change(+e.target.value)}/></label></>
   :index===1?<><h3>What did the team learn?</h3><p>Shorter focus blocks helped the team finish its first draft before lunch.</p><details><summary>Team notes.pdf · Page 3</summary><blockquote>“We split the morning into short blocks and completed the draft at 11:40.”</blockquote></details></>
   :<><h3>Friday review</h3><p>Prepare a short review of this week’s priorities and a checklist for next week.</p><details><summary>Weekly · Friday, 4 PM</summary><p>Saved locally in Studio. Open Schedule to read the latest report.</p></details></>}
  </div>
 </section>
}

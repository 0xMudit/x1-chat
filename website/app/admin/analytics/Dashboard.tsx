"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { useEffect, useState, useTransition } from "react"
import {
  Activity, ArrowDownToLine, AudioLines, CalendarDays, CalendarRange,
  ChevronDown, CircleAlert, Clock3, Cpu, Gauge, Layers3, LockKeyhole,
  LogOut, Monitor, MonitorSmartphone, RefreshCw, Smartphone, Users
} from "lucide-react"
import styles from "./dashboard.module.css"

type Counts = Record<string,number> | null
type Day = {day:string; active:number; fresh:number}
export type Summary = {
  day:string; total:number; daily:number; weekly:number; monthly:number; newCount:number
  platforms:Counts; versions:Counts; todayVersions:Counts; models:Counts; yuri:number
  upgraded:number; failed:number; crashed:number; startup:number|null
  cohort:number; returned:number; trend:Day[]
}
const fmt=(n:number)=>n.toLocaleString("en-US")
const date=(day:string)=>new Date(day).toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"})
const pct=(n:number,total:number)=>total ? Math.round(n*100/total)+"%" : "—"
const ranked=(counts:Counts)=>Object.entries(counts||{}).sort(([a,n],[b,m])=>m-n||a.localeCompare(b))

// Revalidate through the server page so the signed cookie is checked on every refresh.
export function SessionRefresh({waiting=false}:{waiting?:boolean}){
  const router=useRouter()
  const [pending,start]=useTransition()
  useEffect(()=>{
    function refresh(){
      if(document.visibilityState==="visible")start(()=>router.refresh())
    }
    const timer=window.setInterval(refresh,60000)
    window.addEventListener("focus",refresh)
    window.addEventListener("pageshow",refresh)
    return ()=>{
      clearInterval(timer)
      window.removeEventListener("focus",refresh)
      window.removeEventListener("pageshow",refresh)
    }
  },[router])
  if(waiting)return null
  return <button aria-label="Refresh dashboard" title="Refresh dashboard" disabled={pending}
    onClick={()=>start(()=>router.refresh())}><RefreshCw size={15} className={pending?styles.spin:""}/>Refresh</button>
}

function ActivityChart({trend}:{trend:Day[]}){
  const [range,setRange]=useState(7)
  const [hover,setHover]=useState<string|null>(null)
  const days=trend.slice(-range)
  const max=Math.max(1,...days.map(d=>d.active))
  const step=Math.ceil(max/4)
  const ticks=Math.ceil(max/step)
  const top=step*ticks
  const selected=days.find(d=>d.day===hover) || days[days.length-1]
  const csv=["Date (UTC),Active,First seen,Returning",...days.map(d=>[d.day,d.active,d.fresh,d.active-d.fresh].join(","))].join("\r\n")
  return <section className={styles.chart}>
    <div className={styles.row}>
      <h2>Daily activity</h2>
      <div className={styles.toggle} role="group" aria-label="Chart period">
        {[7,30].map(n=><button key={n} aria-pressed={range===n} onClick={()=>{setRange(n);setHover(null)}}>{n} days</button>)}
      </div>
    </div>
    <div className={styles.legend}>
      <strong>{date(selected.day)} · {fmt(selected.active)} active</strong>
      <span>First seen <b>{fmt(selected.fresh)}</b></span>
      <span>Returning <b>{fmt(selected.active-selected.fresh)}</b></span>
    </div>
    <div className={styles.plot} onMouseLeave={()=>setHover(null)}>
      {Array.from({length:ticks+1},(_,i)=><div aria-hidden key={i} className={styles.rule} style={{bottom:100*i/ticks+"%"}}><span>{fmt(i*step)}</span></div>)}
      {days.map(({day,active,fresh},i)=><button type="button" key={day} className={styles.bar} data-new-only={active===fresh}
        aria-label={day+" UTC, "+active+" active, "+fresh+" first seen, "+(active-fresh)+" returning"}
        onFocus={()=>setHover(day)} onPointerEnter={()=>setHover(day)} onClick={()=>setHover(day)}>
        <i style={{height:100*(active-fresh)/top+"%"}}/>
        <i style={{height:100*fresh/top+"%"}}/>
        {(range===7 || [0,7,14,21,29].includes(i)) && <small>{date(day)}</small>}
      </button>)}
    </div>
    <div className={styles.chartFoot}>
      <details><summary>Daily counts <ChevronDown size={14}/></summary>
        <table><thead><tr><th>Date (UTC)</th><th>Active</th><th>First seen</th></tr></thead>
        <tbody>{days.slice().reverse().map(d=><tr key={d.day}><td>{d.day}</td><td>{fmt(d.active)}</td><td>{fmt(d.fresh)}</td></tr>)}</tbody></table>
      </details>
      <a download={"x1-activity-"+range+"d-"+days[days.length-1].day+".csv"} href={"data:text/csv;charset=utf-8,"+encodeURIComponent(csv)}><ArrowDownToLine size={14}/>Export CSV</a>
    </div>
  </section>
}

function Platforms({s}:{s:Summary}){
  const win=s.platforms?.Windows||0
  const android=s.platforms?.Android||0
  return <section className={styles.platform}>
    <div className={styles.row}><h2>Platforms</h2><small>Last 30 days</small></div>
    <div className={styles.ring} style={{background:s.monthly?
      "conic-gradient(var(--peach) "+100*win/s.monthly+"%, var(--mint) 0)":"var(--border)"}}>
      <div><strong>{fmt(s.monthly)}</strong><small>Active</small></div>
    </div>
    {([["Windows",win,Monitor],["Android",android,Smartphone]] as const).map(([name,n,Icon])=>
      <div key={name} className={styles.platformRow}><Icon size={17}/>{name}<b>{fmt(n)}</b><small>{pct(n,s.monthly)}</small></div>)}
  </section>
}

function Breakdown({values,total,empty}:{values:Counts;total:number;empty:string}){
  const rows=ranked(values)
  if(!rows.length)return <p className={styles.empty}>{empty}</p>
  return <div className={styles.list}>{rows.map(([label,count])=>
    <div key={label}>
      <div className={styles.row}><span>{label}</span><b>{fmt(count)} <small>{pct(count,total)}</small></b></div>
      <div className={styles.track}><i style={{width:100*count/Math.max(1,total)+"%"}}/></div>
    </div>)}</div>
}

export function Dashboard({s,updated}:{s:Summary;updated:string}){
  const [today,setToday]=useState(true)
  const cards=[
    ["Active today",s.daily,Activity,"Since midnight UTC"],
    ["Active in 7 days",s.weekly,CalendarDays,"Including today"],
    ["Active in 30 days",s.monthly,CalendarRange,fmt(s.newCount)+" first seen"],
    ["Installations",s.total,MonitorSmartphone,"Seen in 365 days"]
  ] as const
  return <main className={styles.dashboard} id="main-content" tabIndex={-1}>
    <div className={styles.top} data-owner-bar>
      <div className={styles.row}>
        <a href="/" className={styles.brand}><Image src="/logo.svg" unoptimized alt="" width={32} height={32}/>X1 Chat</a>
        <span><LockKeyhole size={13}/>Owner analytics</span>
        <form method="post" action="/admin/session"><button name="action" value="out"><LogOut size={15}/>Sign out</button></form>
      </div>
    </div>
    <div className={styles.wrap}>
      <div className={styles.title}>
        <div><h1>Installation overview</h1><p>Opted-in installations · {date(s.day)}, {s.day.slice(0,4)} UTC</p></div>
        <div className={styles.tools}>
          <small title="Refreshes every minute while visible">Updated {updated.slice(11,19)} UTC</small>
          <SessionRefresh/>
        </div>
      </div>
      <div className={styles.cards}>
        {cards.map(([name,n,Icon,note])=><section key={name}>
          <div className={styles.row}>{name}<Icon size={17}/></div>
          <strong>{fmt(n)}</strong><small>{note}</small>
        </section>)}
      </div>
      <div className={styles.split}>
        <ActivityChart trend={s.trend}/>
        <Platforms s={s}/>
      </div>
      <div className={styles.grid}>
        <section>
          <div className={styles.row}><h2><Layers3 size={17}/>App versions</h2>
            <div className={styles.toggle} role="group" aria-label="Version period">
              <button aria-pressed={today} onClick={()=>setToday(true)}>Today</button>
              <button aria-pressed={!today} onClick={()=>setToday(false)}>30 days</button>
            </div>
          </div>
          <Breakdown values={today?s.todayVersions:s.versions} total={today?s.daily:s.monthly}
            empty={today?"No check-ins today.":"No activity in the last 30 days."}/>
          <p>Latest version reported by each active installation.</p>
        </section>
        <section>
          <div className={styles.row}><h2><Cpu size={17}/>Models used</h2><small>Last 30 days</small></div>
          <Breakdown values={s.models} total={s.monthly} empty="No model use reported yet."/>
          <p>One installation can use several models.</p>
        </section>
        <section>
          <div className={styles.row}><h2><AudioLines size={17}/>Engagement</h2><small>Last 30 days</small></div>
          <dl>
            <dt>Used Yuri</dt><dd>{fmt(s.yuri)}</dd>
            <dt>Yuri adoption</dt><dd>{pct(s.yuri,s.monthly)}</dd>
            <dt>Day 7 retention</dt><dd>{pct(s.returned,s.cohort)}</dd>
          </dl>
          <p>{s.cohort?fmt(s.returned)+" of "+fmt(s.cohort)+" returned exactly 7 days after first use.":"Retention starts 7 days after the first check-in."}</p>
        </section>
      </div>
      <section className={styles.health}>
        <div className={styles.row}><h2><Gauge size={18}/>Reliability</h2><small>Last 30 days</small></div>
        <div>{([
          ["Median startup",s.startup===null?"—":(s.startup/1000).toFixed(2)+" s",Clock3],
          ["Opened a newer version",fmt(s.upgraded),Layers3],
          ["Reported update failures",fmt(s.failed),CircleAlert],
          ["Reported crashes",fmt(s.crashed),Activity]
        ] as const).map(([label,n,Icon])=><div key={label}><small><Icon size={14}/>{label}</small><strong>{n}</strong></div>)}</div>
        <p>Startup uses the first measurement each day. Updates and failures count distinct installations that reported them.</p>
      </section>
      <details className={styles.notes}>
        <summary>How these numbers work <ChevronDown size={15}/></summary>
        <p>Active means X1 Chat checked in during the selected UTC days. It can be closed now. Only installations with usage sharing enabled appear here. Separate profiles and reinstalls can count separately.</p>
        <p>First seen is the first report, which may be later than installation. Returning means a prior report exists. An upgrade counts only if a previous version reported usage. Reports refresh every minute while this page is visible.</p>
      </details>
    </div>
  </main>
}

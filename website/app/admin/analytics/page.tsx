import { cookies } from "next/headers"
import { Activity, LockKeyhole, ArrowUpRight, RefreshCw } from "lucide-react"
import { cookieName, pendingName, overview } from "@/lib/metrics.mjs"
import "./private.css"

export const dynamic = "force-dynamic"
export const metadata = { title:"Installation overview", robots:{index:false,follow:false} }

type Counts = Record<string,number> | null
type Summary = {
  day:string; total:number; daily:number; weekly:number; monthly:number; newCount:number
  platforms:Counts; versions:Counts; models:Counts; yuri:number; upgraded:number
  failed:number; crashed:number; startup:number|null; cohort:number; returned:number
  trend:Array<{day:string;active:number;fresh:number}>
}
const fmt=(value:number)=>value.toLocaleString("en-US")
function Breakdown({title,values,total}:{title:string;values:Counts;total:number}){
  const rows=Object.entries(values||{}).sort((a,b)=>b[1]-a[1])
  return <section><h2>{title}</h2>
    {!rows.length && <p>No reports in the last 30 days.</p>}
    {rows.map(([label,count])=><div className="metric-row" key={label}>
      <div><span>{label}</span><b>{fmt(count)}</b></div>
      <meter aria-label={label} min={0} max={Math.max(1,total)} value={count}/>
    </div>)}
  </section>
}
function Dashboard({s}:{s:Summary}){
  const peak=Math.max(1,...s.trend.map(d=>d.active))
  return <>
    <div className="private-head"><div><h1>Installation overview</h1>
    <p>Opted-in installations · Through {s.day} UTC</p></div>
    <div><a href="/admin/analytics"><RefreshCw size={15}/> Refresh</a>
    <form action="/admin/session" method="post"><button name="action" value="out">Sign out</button></form></div></div>
    <div className="private-kpis">
      {([["Seen in 365 days",s.total],["Active today",s.daily],["Active in 7 days",s.weekly],["Active in 30 days",s.monthly]] as const).map(([name,n])=>
        <section key={name}><span>{name}</span><strong>{fmt(n)}</strong></section>)}
    </div>
    <section className="private-chart">
      <div><h2><Activity size={18}/> Last 30 days</h2><p>Active <b>●</b> &nbsp; First seen <em>●</em> &nbsp; {fmt(s.newCount)} new</p></div>
      {s.monthly===0?<div className="private-empty"><h3>Waiting for the first check-in</h3><p>Counts begin when someone turns on usage sharing in a supported build.</p></div>:
      <div className="private-plot">
        {s.trend.map(({day,active,fresh})=><div key={day} title={day+" · "+active+" active · "+fresh+" new"}>
          <i style={{height:100*active/peak+"%"}}/><i style={{height:100*fresh/peak+"%"}}/></div>)}
      </div>}
      <div><small>{s.trend[0].day}</small><small>{s.day}</small></div>
      <details><summary>Daily counts</summary><table><thead><tr><th>Date (UTC)</th><th>Active</th><th>First seen</th></tr></thead>
        <tbody>{s.trend.slice().reverse().map(r=><tr key={r.day}><td>{r.day}</td><td>{fmt(r.active)}</td><td>{fmt(r.fresh)}</td></tr>)}</tbody></table></details>
    </section>
    <h2>Usage and reliability <small> · Last 30 days</small></h2>
    <div className="private-grid">
      <Breakdown title="Platforms" values={s.platforms} total={s.monthly}/>
      <Breakdown title="Latest versions" values={s.versions} total={s.monthly}/>
      <Breakdown title="Models used" values={s.models} total={s.monthly}/>
      <section><h2>Activity</h2><dl>
        <dt>Used Yuri</dt><dd>{fmt(s.yuri)}</dd>
        <dt>Day 7 retention</dt><dd>{s.cohort?Math.round(100*s.returned/s.cohort)+"%":"—"}</dd></dl>
        <p>{s.returned} of {s.cohort} eligible installs returned exactly seven days after first use.</p></section>
      <section><h2>Updates</h2><dl><dt>Launched a newer version</dt><dd>{fmt(s.upgraded)}</dd>
        <dt>Update failures</dt><dd>{fmt(s.failed)}</dd></dl><p>One count per installation in each group.</p></section>
      <section><h2>App health</h2><dl><dt>Median startup</dt><dd>{s.startup===null?"—":(s.startup/1000).toFixed(2)+" s"}</dd>
        <dt>Reported crashes</dt><dd>{fmt(s.crashed)}</dd></dl><p>First measured startup per day. Crash counts include only installations able to report a failure.</p></section>
    </div>
    <p className="private-note">Activity is recorded on a day the app is opened or used. Multiple profiles or reinstalls can count separately. Offline or opted-out devices may be missing. Past reports expire with retention, so these counts cannot confirm current installation or uninstallation.</p>
  </>
}
export default async function Page({searchParams}:{searchParams:{error?:string}}){
  const step=!!cookies().get(pendingName)?.value
  const errors=new Map([
    ['limited','Too many attempts or emails. Wait before trying again.'],
    ['invalid','Check the owner email and password and try again.'],
    ['mail','The link could not be sent. Try again later.'],
    ['code','Open the latest link in the same browser where you started. If it expired, sign in again.'],
    ['unavailable','Sign-in is temporarily unavailable. Try again in a moment.']
  ])
  const error=errors.get(searchParams.error||'')
  const token=cookies().get(cookieName)?.value
  let report:Summary|null=null, unavailable=false
  try { report=await overview(token) } catch { unavailable=true }
  return <main id="main-content" tabIndex={-1} className="private-x1">
    <div className="private-label"><LockKeyhole size={14}/> X1 Chat &nbsp; / &nbsp; Owner access</div>
    {unavailable?<section><h1>Reports unavailable</h1><p>Check the Supabase connection and refresh.</p></section>:
      report?<Dashboard s={report}/>:<section className="private-login">
        <div className="login-steps" aria-label={step?'Step 2 of 2':'Step 1 of 2'}>
          <span className={!step?'is-current':''}>1 · Sign in</span><span className={step?'is-current':''}>2 · Verify email</span>
        </div>
        <h1>{step?'Check your email':'Private analytics'}</h1>
        <p>{step?'Open the verification link in the same browser within ten minutes. If the email opens inside a mail app, copy the link into this browser.':'Use your owner email and dashboard password. On your first visit, choose a new password. It becomes active once you verify your email.'}</p>
        {!step && <form method="post" action="/admin/session">
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" required autoComplete="username" name="email" maxLength={254}/>
            <label htmlFor="password">Password · at least 12 characters</label>
            <input id="password" type="password" required autoComplete="current-password" name="password" minLength={12} maxLength={128}/>
          <button name="action" value="start">Send verification link <ArrowUpRight size={17}/></button>
        </form>}
        {error && <p role="alert">{error}</p>}
        {step && <form method="post" action="/admin/session"><button className="restart-login" name="action" value="out">Start again</button></form>}
        <small>Owner sessions last eight hours.</small>
      </section>}
  </main>
}

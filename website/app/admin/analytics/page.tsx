import { cookies } from "next/headers"
import { LockKeyhole, ArrowUpRight } from "lucide-react"
import { cookieName, pendingName, overview } from "@/lib/metrics.mjs"
import { Dashboard, SessionRefresh, type Summary } from "./Dashboard"
import "./private.css"

export const dynamic = "force-dynamic"
export const metadata = { title:"Installation overview", robots:{index:false,follow:false} }

export default async function Page({searchParams}:{searchParams:Promise<{error?:string}>}){
  const step=!!(await cookies()).get(pendingName)?.value
  const errors=new Map([
    ['limited','Too many attempts or emails. Wait before trying again.'],
    ['invalid','Check the owner email and password and try again.'],
    ['mail','The link could not be sent. Try again later.'],
    ['code','Open the latest link in the same browser where you started. If it expired, sign in again.'],
    ['unavailable','Sign-in is temporarily unavailable. Try again in a moment.']
  ])
  const error=errors.get((await searchParams).error||'')
  const token=(await cookies()).get(cookieName)?.value
  let report:Summary|null=null, unavailable=false
  try { report=await overview(token) } catch { unavailable=true }
  if (report) return <Dashboard s={report} updated={new Date().toISOString()} />
  return <main id="main-content" tabIndex={-1} className="private-x1">
    <div className="private-label"><LockKeyhole size={14}/> X1 Chat &nbsp; / &nbsp; Owner access</div>
    {unavailable?<section><h1>Reports unavailable</h1><p>Check the Supabase connection and refresh.</p><a href="/admin/analytics">Try again</a></section>:
      <section className="private-login">
        {step && <SessionRefresh waiting/>}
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

'use client'

import {useEffect,useState} from 'react'
import {Sunrise,AudioLines,ImagePlus,MessagesSquare,ShieldCheck} from 'lucide-react'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog'
import {Button} from '@/components/ui/button'
import {NapoleanAccess} from './NapoleanAccess'
import metadata from '../package.json'
const {version}=metadata

const releases=[
  [version,'Refined','Customize your sunrise, resize the sidebar, pin favorite commands and open a split workspace alongside chat.'],
  ['2.0.2-beta.36','Chat and report recovery','X1 flags interrupted replies and retries unfinished reports on return. Chat names save more reliably. Try simple decimals, fractions or a direct question about a fact in your message. Beta 36 verifies signed updates without a Windows publisher signature.'],
  ['2.0.2-beta.35','Local answers and startup','Knowledge quotes matching passages. Chat and reports calculate basic arithmetic directly. X1 avoids a startup failure on an affected Radeon Vega 8 driver. Beta 35 has a signed update manifest and no Windows publisher signature.'],
  ['2.0.2-beta.34','Open Studio','Find Studio in Tools for research, local documents, scheduled reports, previews and encrypted transfers. Try Ctrl+Shift+Space for X1 Quick. Beta 34 verifies signed updates without a Windows publisher signature.'],
  ['2.0.2-beta.33','Windows updates','X1 verifies the signed update manifest and reuses intact model files. Beta 33 has no Windows publisher signature. For a new installation, compare the installer checksum with the one on our download page.'],
  ['2.0.2-beta.32','One menu for slash commands','Type / to browse Napolean, connected plugins, chat commands and skills. Type a PC task or select with Tab, Enter or a click. For unfamiliar requests, review the local model’s plan before any steps run.'],
  ['2.0.2-beta.31','Meet Napolean','Try “Find PDFs over 10 MB in Documents” or “Open Notepad then type Meeting notes”. Review window access before tasks begin. Choose Local or API above your draft. Change access in Settings → Yuri.'],
  ['2.0.2-beta.30','Ask by meaning. Check the fix.','Use Code to search a project by meaning or test a JavaScript fix before saving. Open Settings → Yuri to test your microphone and enable Ctrl+Alt+D for dictation in supported Windows apps.'],
  ['2.0.2-beta.29','Pick up where you left off','Keep memories separate by category in Settings → Chat, restore archived conversations or recover chats from Trash. Attach JSON Lines files with line citations. Open Code for project changes and Yuri for task review.'],
  ['2.0.2-beta.28','Stay in control','Enjoy a simpler startup screen. Choose Beta or Stable in Settings → Updates. X1 can restart a stopped model without closing your workspace. Workspace backups now preserve conversation branches and can include category instructions. Ctrl+Alt+Y stops Yuri and cancels pending tool requests.'],
  ['2.0.2-beta.27','Optional analytics','Choose whether to share daily usage statistics in Settings → Privacy. Sharing is off by default.'],
  ['2.0.2-beta.26','Faster conversations','Scroll long chats in smaller pages and resume Yuri faster between turns.'],
  ['2.0.2-beta.24','Compare and organize','Press Ctrl+K to compare models, check estimated API usage and schedule reminders. Index a folder in Code or browse new branches in Workspace. Enable a local follow-up in Yuri settings.'],
  ['2.0.2-beta.23','Dawn','Open Commands with Ctrl+K, save a prompt, or edit a reply in Canvas. Attach up to four documents for local comparison. Try /research and a topic to review online sources. Yuri can resume interrupted tasks in shared windows. API answers can stream as they arrive.'],
  ['2.0.2-beta.22','Recall prompts and explore API models','Press ↑ in an empty prompt box to recall your last question. Use ↓ to return to your draft. Settings → API models now lets you browse models from nine providers or use a custom HTTPS endpoint. The startup window shows your version.'],
  ['2.0.2-beta.21','Skills, one-click Yuri and optional APIs','Choose the sparkle beside the model for 100 skills, or create your own. Talk to Yuri starts listening immediately. Find voice controls and optional API models in Settings. Type /cmd open for local file commands. Review learned suggestions in Settings → Chat.'],
  ['2.0.2-beta.20','Faster navigation and prompt suggestions','Find chats with Ctrl+F even when Tools is collapsed. Type two characters for local suggestions, use Tab to complete, or Esc to dismiss. Change suggestions in Settings → Chat. Review searches and Yuri actions in the new dialogs.'],
  ['2.0.2-beta.19','Personal memory and online search','Use Memory on the home screen to review, edit or pause what X1 remembers on this PC. Temporary chats skip memory. Type “Search online” for a topic or news, or ask about today’s weather in your city. Review what goes online before sharing.'],
  ['2.0.2-beta.18','A faster start','Watch the native startup window while X1 checks model files and prepares your workspace. Text attachments now show their size and support UTF-16.'],
  ['2.0.2-beta.17','Smaller Windows updates','X1 reuses matching files from your installation to reduce downloads. Future updates show transfer speed and estimated time remaining. Quit normally or choose Restart to update when the download finishes.'],
  ['2.0.2-beta.16','Plugins and background replies','Open Plugins in the sidebar, enable a service and type / in chat. Review each request before it leaves your PC. Drag chats into categories and set instructions from the category menu. Switch chats while replies finish or scroll up and use the down arrow to catch up.'],
  ['2.0.2-beta.15','Choose how X1 runs','Choose a model in the message box, check your processor and test its speed. Organize chats by category, open full-page Settings and connect tools. Yuri adds task history, pause between app steps and optional Hindi voice input.'],
  ['2.0.2-beta.14','A quieter workspace','Start with the centered message box, compact quick starts and Talk to Yuri. Use the three dots beside Settings for appearance and updates. Open the menu at the top of a conversation to export it.'],
  ['2.0.2-beta.13','Your chat workspace','Try eight editable quick starts with Shuffle, attach a document or image, or talk to Yuri from the message box. Find Workspace, Code and Workflows in the sidebar. Temporary chat clears the conversation when you leave it.'],
  ['2.0.2-beta.12','Multi-step browser tasks','Open Workflows → Browser · Multi-step task, or tell Yuri “Browser task in Brave, open example.org then read page”. Review the plan before starting. Say “Continue browser” for more steps.'],
  ['2.0.2-beta.11','Choose your browser','Ask X1 Chat or Yuri to search in Firefox, Brave or Chrome. Try “Search Google for urbanization and download notes in Brave”. Share a browser window with Yuri to scroll, change tabs or go back.'],
  ['2.0.2-beta.10','Yuri voice and local projects','Preview the offline film voice in Yuri. Open Code to work on a project folder. Attach PDFs or text files and use Workspace for backups, search and bookmarks.'],
  ['2.0.2-beta.9','Maximized windows and update checks','X1 Chat opens maximized. Choose Check for updates below Appearance in the sidebar, then Restart to update when ready. You can also attach WebP images to chat.'],
  ['2.0.2-beta.8','Hey Yuri & Windows tray','Say “Hey Yuri”, wait for Listening, then ask a question. Open Yuri → Windows & shortcuts for optional sign-in and tray settings. Ctrl+Alt+Space starts one voice request.'],
  ['2.0.2-beta.7','Hands-free tasks','Choose up to six windows, then ask Yuri to move text between them. Use Run in background for a floating prompt and voice controls.'],
  ['2.0.2-beta.6','Voice and window sharing','Talk continuously, describe a shared window and review a sequence of clicks or typing.'],
  ['2.0.2-beta.5','Smaller updates','Windows checks for signed updates and reuses the model already on your PC.'],
]

export function Welcome(){
  const [page,setPage]=useState<'start'|'changes'|'setup'|'access'|null>(null)
  useEffect(()=>{
    let mounted=true
    const api=window.yuri
    if(api)void Promise.all([api.welcome(),api.napoleanAccess?.()]).then(([show,access])=>{
      if(mounted)setPage(access&&!access.configured?'setup':show?'start':null)
    }).catch(()=>{})
    const permissions=()=>setPage('access')
    window.addEventListener('x1-napolean',permissions)
    const changes=()=>setPage('changes')
    window.addEventListener('x1-changelog',changes)
    return ()=>{mounted=false;window.removeEventListener('x1-napolean',permissions);window.removeEventListener('x1-changelog',changes)}
  },[])
  function dismiss(){
    setPage(null)
    void window.yuri?.welcomed().catch(()=>{})
  }
  if(page==='setup'||page==='access')return <NapoleanAccess initial={page==='setup'} close={page==='setup'?dismiss:()=>setPage(null)}/>
  const intro=page==='start'
  return <Dialog open={!!page} onOpenChange={open=>{if(!open)dismiss()}}>
    <DialogContent className="max-w-[490px] gap-5">
      <div className="space-y-2 pr-6">
        <p className="text-xs font-medium text-muted-foreground">X1 Chat · v{version}</p>
        <DialogTitle className="text-2xl">{intro?'Welcome to X1 Chat':'What’s new'}</DialogTitle>
      </div>
      <DialogDescription>{intro?'Connect to the internet for the first download (model and image support), additional models and updates. Once the model is on this PC, you can chat offline.':'Recent changes to the Windows beta'}</DialogDescription>
      <div className="ref-tour">
        <Sunrise size={32}/><strong>{intro?'Make this space yours':'Beta 37 · Refined'}</strong>
        <div className="flex flex-wrap gap-2">{[['Commands','x1-commands'],['Studio','x1-studio'],['Split workspace','x1-split']].map(([name,action])=><Button key={name} size="sm" variant="outline" onClick={()=>{dismiss();requestAnimationFrame(()=>window.dispatchEvent(new Event(action)))}}>{name}</Button>)}</div>
      </div>
      {intro?<div className="space-y-4 text-sm">
        <div className="flex gap-3"><MessagesSquare className="shrink-0 text-primary" size={19}/><div><strong>Ask a question</strong><p className="text-muted-foreground">Saved chats remember preferences and recent questions on this PC. Select Memory to review or pause it. Use Temporary chat on a shared PC.</p></div></div>
        <div className="flex gap-3"><ImagePlus className="shrink-0 text-primary" size={19}/><div><strong>Try a picture</strong><p className="text-muted-foreground">Attach an image and ask what’s in it. Check important answers for mistakes.</p></div></div>
        <div className="flex gap-3"><AudioLines className="shrink-0 text-primary" size={19}/><div><strong>Talk to Yuri · Ctrl+Shift+Y</strong><p className="text-muted-foreground">Choose Hey Yuri for a wake phrase or press Ctrl+Alt+Space to speak once. Share only windows you trust.</p></div></div>
        <div className="flex gap-3 rounded-lg bg-primary/10 p-3"><ShieldCheck className="shrink-0 text-primary" size={19}/><p className="text-xs leading-relaxed">Voice and window access are optional. Ctrl+Alt+Y stops an active session. Check suggested actions before approving. Usage sharing is off by default. You can opt in under Settings → Privacy.</p></div>
      </div>:<div className="space-y-4">
        {releases.map(([v,title,detail])=><div key={v} className="border-l-2 border-primary/40 pl-3">
          <p className="text-xs text-primary">v{v}</p><strong className="text-sm">{title}</strong>
          <p className="text-sm text-muted-foreground">{detail}</p></div>)}
      </div>}
      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={()=>setPage(intro?'changes':'start')}>{intro?'View changelog':'Quick start'}</Button>
        <Button onClick={dismiss}>{intro?'Start chatting':'Done'}</Button>
      </div>
    </DialogContent>
  </Dialog>
}

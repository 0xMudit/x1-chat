export function calendarEntry(title:string,at:number,id:string){
 const utc=(ms:number)=>new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g,'')
 const escaped=title.replace(/[\r\n]+/g,' ').replace(/[\\;,]/g,'\\$&')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//X1 Chat//Reminders//EN','BEGIN:VEVENT',
  'UID:'+id+'@x1.local','DTSTAMP:'+utc(Date.now()),'DTSTART:'+utc(at),'DTEND:'+utc(at+900000),
  'SUMMARY:'+escaped,'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:X1 reminder',
  'END:VALARM','END:VEVENT','END:VCALENDAR','']
 return lines.map(line=>{
   let out='',size=0
   for(const ch of line){
     const bytes=new TextEncoder().encode(ch).length
     if(size+bytes>75){out+='\r\n ';size=1}
     out+=ch;size+=bytes
   }
   return out
 }).join('\r\n')
}

export function wordDocument(text:string){
 const rtf=text.replace(/\r\n?/g,'\n').replace(/[{}\\]|[^\x20-\x7e]/g,c=>{
  if(c==='\n')return '\\par\n'
  if(c==='\t')return '\\tab '
  const n=c.charCodeAt(0)
  return n>=32&&n<127?'\\'+c:'\\u'+(n>32767?n-65536:n)+'?'
 })
 return '{\\rtf1\\ansi\\uc1\\deff0{\\fonttbl{\\f0 Calibri;}}\\f0\\fs24 '+rtf+'}'
}

export function googleDraft(subject:string,body:string,to:string,at?:number){
 if(!subject.trim()||subject.length>120||body.length>1500||/[\r\n]/.test(subject))return ''
 const utc=(ms:number)=>new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g,'')
 if(at!==undefined&&(!Number.isFinite(at)||Math.abs(at)>8e15))return ''
 if(at===undefined&&!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to))return ''
 const link=at===undefined?'https://mail.google.com/mail/?'+new URLSearchParams({view:'cm',fs:'1',to,su:subject,body}):
  'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:subject,details:body,dates:utc(at)+'/'+utc(at+1800000)})
 return link.length<=8000?link:''
}

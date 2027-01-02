import {expect, it} from 'vitest'
import {isJob,jobDue,nextAfterRun,type Job} from './studio'
const now = new Date(2027,0,2,10).getTime()
const job:Job={id:'j',kind:'report',text:'a report',repeat:'once',next:now+3600000}
it('recovers interrupted drafts including legacy jobs with no next date',()=>{
 expect(jobDue({...job,next:0,result:'Running…'},now)).toBe(true)
 expect(jobDue({...job,next:0,result:'Running…',kind:'reminder'},now)).toBe(false)
 expect(jobDue({...job,next:0,result:'done'},now)).toBe(false)
 expect(jobDue({...job,requested:true},now)).toBe(true)
 expect(isJob({...job,requested:'false'} as unknown as Job)).toBe(false)
})
it('preserves the next scheduled time when a repeating job is run early',()=>{
 expect(nextAfterRun({...job,repeat:'weekly',requested:true},now)).toBe(job.next)
 expect(nextAfterRun({...job,repeat:'daily',next:now-180000},now)).toBeGreaterThan(now)
 expect(nextAfterRun(job,now)).toBe(0)
})

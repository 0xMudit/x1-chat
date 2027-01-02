import {expect,it} from 'vitest'
import {daylight,placeBefore,period,readableInk,hsl,rememberTool,useLook,defaults} from './refined'
it('preserves local calendar boundaries across a new year',()=>{
 const now=new Date(2027,0,2,10)
 expect([2,1,0,-1,-4,-5].map(d=>period(+new Date(2027,0,d,3),now))).toEqual(['Today','Yesterday','Last 7 days','Last 7 days','Last 7 days','Earlier'])
})
it('schedules at the hour including overnight',()=>{
 expect([6,7,18,19].map(h=>daylight(h,7,19))).toEqual([false,true,true,false])
 expect([6,7,18,19].map(h=>daylight(h,19,7))).toEqual([true,false,false,true])
})
it('does not lose categories on stale drop',()=>{
 expect(placeBefore(['a','b','c'],'c','a')).toEqual(['c','a','b'])
 expect(placeBefore(['a','b','c'],'a','c')).toEqual(['b','a','c'])
 expect(placeBefore(['a','b'],'c','a')).toEqual(['a','b'])
})
it('chooses contrasting ink including edge cases',()=>{
 expect(readableInk('#ffffff')).toBe('0 0% 0%')
 expect(readableInk('#000000')).toBe('0 0% 100%')
 expect(hsl('#ff0000')).toBe('0 100% 50%')
 expect(hsl('#000000')).toBe('0 0% 0%')
})
it('deduplicates command history and bounds it',()=>{
 useLook.setState(defaults)
 for(let i=0;i<12;i++)rememberTool('test'+i)
 rememberTool('test8')
 expect(useLook.getState().recent).toEqual([8,11,10,9,7,6,5,4].map(i=>'test'+i))
 useLook.setState(defaults)
})

import library from './skills.json'
export type Skill=typeof library[number]
export const builtins:Skill[]=library
export function resolveSkill(text:string,custom:Skill[]){
  const match=/^\/([a-z0-9-]+)(?:\s+|$)/i.exec(text)
  if(!match)return
  const skill=builtins.concat(custom).find(s=>s.id===match[1].toLowerCase())
  if(skill)return {skill,question:text.slice(match[0].length)}
}
export function validSkill(s:Skill){
  return !!s && typeof s.id==='string' && /^my-[a-z0-9-]{1,60}$/.test(s.id) &&
    s.group==='Mine' && typeof s.name==='string' && !!s.name.trim() && s.name.length<=50 &&
    typeof s.instruction==='string' && !!s.instruction.trim() && s.instruction.length<=1500
}

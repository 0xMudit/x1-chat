import {expect,it} from 'vitest'
import {mentionAt} from './usePlugins'

it('offers suggestions only at a standalone mention and replaces the whole token',()=>{
  expect(mentionAt('@',1)).toEqual({start:0,end:1,filter:''})
  expect(mentionAt('Ask @Learn for examples',7)).toEqual({start:4,end:10,filter:'le'})
  expect(mentionAt('Email me@example.org',12)).toBeNull()
  expect(mentionAt('@Learn ',7)).toBeNull()
  expect(mentionAt('line\n@My-Repo',13)).toEqual({start:5,end:13,filter:'my-repo'})
})

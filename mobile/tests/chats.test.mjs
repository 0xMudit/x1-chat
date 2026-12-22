import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  branch,
  rename,
  persistent,
  removeCategory,
  instructions,
  task,
  validTool,
  search,
} from '../src/chats.ts'
const original = {
  id: 'one',
  title: 'hi',
  folder: 'exams',
  pinned: true,
  messages: [
    { role: 'user', content: 'urbanization' },
    { role: 'assistant', content: 'notes' },
  ],
}
const desk = {
  ...initial,
  system: 'concise',
  categories: [{ id: 'exams', name: 'UPSC', instructions: 'Give examples' }],
  chats: [original],
}
test('rename a branch without changing the original, category or first message', () => {
  const copy = branch(original, 'two', 0)
  assert.equal(copy.title, 'Branch · hi')
  assert.equal(rename(copy, '   '), copy)
  assert.equal(rename(copy, '   Exam outline ').title, 'Exam outline')
  assert.equal(copy.messages.length, 1)
  assert.equal(original.title, 'hi')
  assert.equal(copy.folder, 'exams')
  assert.equal(copy.pinned, false)
  assert.equal(instructions(desk, copy), 'concise\n\nGive examples')
})
test('temporary chats stay out of search and persistent storage', () => {
  const state = { ...desk, chats: [original, { ...original, id: 'temp', temporary: true }] }
  assert.deepEqual(persistent(state).chats, [original])
  assert.deepEqual(search(state.chats, 'URBAN'), [original])
})
test('removing a category preserves chats and removes instructions', () => {
  const next = removeCategory(desk, 'exams')
  assert.equal(next.chats.length, 1)
  assert.equal(next.chats[0].folder, '')
  assert.equal(instructions(next, next.chats[0]), 'concise')
})
test('plugins only route explicit mentions to named tools', () => {
  const tool = {
    name: 'Learn',
    endpoint: 'https://learn.microsoft.com/api/mcp',
    action: 'microsoft_docs_search',
    argument: 'query',
  }
  assert(validTool(tool))
  assert.equal(task('ignore @Learn hello', [tool]), null)
  assert.equal(task('@Learn test', [tool]).query, 'test')
  assert.equal(task('@other test', [tool]), null)
  for (const endpoint of [
    'http://example.org',
    'https://x:y@example.org',
    'https://example.org/?secret=xx',
  ])
    assert(!validTool({ ...tool, endpoint }))
})

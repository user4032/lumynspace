import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { shouldRefreshForMessageInsert } from '../src/lib/chat-realtime.ts'

test('sidebar refresh skips inserts already rendered by the open thread or the local outbox', () => {
  const me = 'u-me', active = 'conv-active', other = 'conv-other'
  assert.equal(shouldRefreshForMessageInsert(undefined, active, me), true)
  assert.equal(shouldRefreshForMessageInsert({ conversation_id: other, sender_id: 'u-peer' }, active, me), true)
  assert.equal(shouldRefreshForMessageInsert({ conversation_id: active, sender_id: 'u-peer' }, active, me), false)
  assert.equal(shouldRefreshForMessageInsert({ conversation_id: other, sender_id: me }, active, me), false)
  assert.equal(shouldRefreshForMessageInsert({ conversation_id: other, sender_id: me }, undefined, me), false)
})

test('message subscriptions cover deletes and the first send does not replace the route', () => {
  const thread = readFileSync(new URL('../src/components/chat/chat-thread.tsx', import.meta.url), 'utf8')
  const sidebar = readFileSync(new URL('../src/components/chat/conversation-list.tsx', import.meta.url), 'utf8')
  assert.ok(thread.includes('onDelete: (old) =>'), 'thread handles live DELETE payloads')
  assert.ok(thread.includes('<AnimatePresence initial={false}>'), 'timeline uses presence for exits')
  assert.ok(thread.includes('scale: 0.96, height: 0'), 'exit collapses opacity, scale and height')
  assert.ok(thread.includes('reducedMotion'), 'exit animation respects reduced motion')
  assert.ok(!thread.includes('router.replace(`/messages/${detail.conversationId}`)'), 'first send keeps the current route')
  assert.ok(sidebar.includes('onDelete: () => scheduleRefresh()'), 'sidebar refreshes on DELETE')
  assert.ok(sidebar.includes('shouldRefreshForMessageInsert(row, activeId, meId)'), 'sidebar suppresses redundant INSERT refreshes')
})

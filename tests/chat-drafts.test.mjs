import test from 'node:test'
import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import {chatDraftScope,clearChatDrafts,emptyChatDraft,readChatDraft,readChatDraftHint,writeChatDraftHint} from '../src/lib/chat-drafts.ts'

test('chat drafts survive a fresh reader, isolate accounts and conversations, reject stale writes and tolerate denied storage',async()=>{
  const dom=new JSDOM('',{url:'https://lumyn.test'}),previous=globalThis.window
  globalThis.window=dom.window
  try{
    const value={...emptyChatDraft(),text:'Моя незавершена думка',stamp:Date.now()}
    assert.equal(writeChatDraftHint('alice','dm:bob',value),true)
    assert.equal((await readChatDraft('alice','dm:bob')).text,value.text,'text is recoverable even if IndexedDB is unavailable')
    assert.equal(readChatDraftHint('bob','dm:alice'),null)
    assert.equal(readChatDraftHint('alice','dm:carol'),null)
    writeChatDraftHint('alice','dm:bob',{...value,text:'Новіша чернетка',stamp:value.stamp+1})
    writeChatDraftHint('alice','dm:bob',value)
    assert.equal(readChatDraftHint('alice','dm:bob').text,'Новіша чернетка','late cleanup from another tab cannot overwrite newer typing')
    writeChatDraftHint('bob','dm:alice',{...value,text:'Інший акаунт'})
    await clearChatDrafts('alice').catch(()=>{})
    assert.equal(readChatDraftHint('alice','dm:bob'),null)
    assert.equal(readChatDraftHint('bob','dm:alice').text,'Інший акаунт')
    assert.equal(chatDraftScope({id:'username',user:{id:'bob'}}),chatDraftScope({id:'actual-conversation-uuid',user:{id:'bob'}}),'starting the remote DM does not move the next draft to a different key')
    assert.equal(chatDraftScope({id:'uuid',saved:true,user:{id:'alice'}}),'saved')
    Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Denied','SecurityError')}})
    assert.equal(readChatDraftHint('alice','dm:bob'),null)
    assert.equal(writeChatDraftHint('alice','dm:bob',value),false)
    assert.equal((await readChatDraft('alice','dm:bob')).text,'')
  }finally{dom.window.close();globalThis.window=previous}
})

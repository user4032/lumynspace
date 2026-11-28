import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"

test("conversation list summaries return exact unread counts, previews, peer reads, and only the caller's chats", async () => {
  const db = new PGlite()
  const owner = "10000000-0000-4000-8000-000000000001"
  const peer = "10000000-0000-4000-8000-000000000002"
  const stranger = "10000000-0000-4000-8000-000000000003"
  const oldChat = "20000000-0000-4000-8000-000000000001"
  const busyChat = "20000000-0000-4000-8000-000000000002"
  const privateChat = "20000000-0000-4000-8000-000000000003"
  const login = async (id, extra = {}) => {
    await db.exec("reset role")
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: id, ...extra })])
    await db.exec("set role authenticated")
  }

  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      grant usage on schema auth, public to anon, authenticated;
      create function auth.uid() returns uuid language sql stable as $$
        select (nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid
      $$;
      create function public.lumyn_mfa_allowed() returns boolean language sql stable as $$
        select coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'mfa')::boolean, true)
      $$;
      create function public.lumyn_account_active() returns boolean language sql stable as $$
        select coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'active')::boolean, true)
      $$;
      create function public.lumyn_session_active() returns boolean language sql stable as $$
        select coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'session')::boolean, true)
      $$;
      create table public.conversation_members(
        conversation_id uuid not null,
        user_id uuid not null,
        joined_at timestamptz not null,
        last_read_at timestamptz not null,
        primary key(conversation_id, user_id)
      );
      create table public.messages(
        id uuid primary key,
        conversation_id uuid not null,
        sender_id uuid not null,
        content text not null,
        created_at timestamptz not null,
        reply_to uuid,
        edited_at timestamptz,
        attachments jsonb not null default '[]'::jsonb
      );
      create function public.is_conversation_member(p_conversation uuid) returns boolean
        language sql stable security definer set search_path='' as $$
          select exists(select 1 from public.conversation_members where conversation_id=p_conversation and user_id=auth.uid())
        $$;
      grant select on public.conversation_members, public.messages to authenticated;
      alter table public.conversation_members enable row level security;
      alter table public.messages enable row level security;
      create policy members_select on public.conversation_members for select to authenticated
        using (public.is_conversation_member(conversation_id));
      create policy messages_select on public.messages for select to authenticated
        using (public.is_conversation_member(conversation_id));
      insert into public.conversation_members values
        ('${oldChat}', '${owner}', '2024-01-01', '2025-01-01'),
        ('${oldChat}', '${peer}', '2024-01-01', '2025-01-04'),
        ('${busyChat}', '${owner}', '2024-01-01', '2025-12-31'),
        ('${busyChat}', '${peer}', '2024-01-01', '2025-12-31'),
        ('${privateChat}', '${stranger}', '2024-01-01', '2025-12-31');
      insert into public.messages(id, conversation_id, sender_id, content, created_at) values
        ('30000000-0000-4000-8000-000000000001', '${oldChat}', '${peer}', 'unread', '2025-01-02'),
        ('30000000-0000-4000-8000-000000000002', '${oldChat}', '${owner}', 'last message', '2025-01-03');
      insert into public.messages(id, conversation_id, sender_id, content, created_at)
        select ('30000000-0000-4000-8001-' || lpad(n::text, 12, '0'))::uuid,
          '${busyChat}', '${peer}', 'recent ' || n, '2026-02-01'::timestamptz + n * interval '1 second'
        from generate_series(1, 205) as n;
    `)

    const migration = await readFile(new URL("../supabase/migrations/0047_chat_list_summaries.sql", import.meta.url), "utf8")
    const rollout = await readFile(new URL("../supabase/apply-chat-list-summaries.sql", import.meta.url), "utf8")
    assert.equal(rollout.replaceAll("\r\n", "\n"), migration.replaceAll("\r\n", "\n"))
    const queries = await readFile(new URL("../src/lib/queries.ts", import.meta.url), "utf8")
    assert.match(queries, /const me = await myId\(supabase\)[\s\S]{0,200}conversation_list_summaries/, "guests never call the authenticated summaries RPC")
    assert.match(queries, /\.slice\(0, 100\)/, "conversation list keeps the previous hundred-chat bound")
    await db.exec(migration)
    await db.exec(migration)

    await login(owner)
    const result = await db.query("select * from public.conversation_list_summaries()")
    assert.equal(result.rows.length, 2, "the function only returns conversations belonging to the caller")
    const old = result.rows.find(row => row.conversation_id === oldChat)
    const busy = result.rows.find(row => row.conversation_id === busyChat)
    assert.equal(Number(old.unread_count), 1)
    assert.equal(old.last_content, "last message")
    assert.equal(new Date(old.peer_read_at).toISOString(), "2025-01-03T00:00:00.000Z")
    assert.equal(Number(busy.unread_count), 205, "unread counts are not truncated by a global message limit")
    assert.equal(busy.last_content, "recent 205")

    await login(owner, { mfa: false })
    assert.equal((await db.query("select * from public.conversation_list_summaries()")).rows.length, 0)
    await login(owner, { session: false })
    assert.equal((await db.query("select * from public.conversation_list_summaries()")).rows.length, 0)
  } finally {
    await db.close()
  }
})

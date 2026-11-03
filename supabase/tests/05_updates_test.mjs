// Ізольований PostgreSQL у пам’яті; жодних підключень до робочої бази.
// npm install --prefix <temporary-directory> --no-save @electric-sql/pglite
// node supabase/tests/05_updates_test.mjs <temporary-directory>
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { resolve } from "node:path"

const require = createRequire(resolve(process.argv[2] ?? ".", "package.json"))
const { PGlite } = require("@electric-sql/pglite")
const db = new PGlite()
const admin = "00000000-0000-4000-8000-000000000001"
const otherAdmin = "00000000-0000-4000-8000-000000000002"
const member = "00000000-0000-4000-8000-000000000003"
const rows = async (sql, params = []) => (await db.query(sql, params)).rows
const denied = async (sql, params = []) => {
  await assert.rejects(db.query(sql, params), (error) => error.code === "42501" || error.code === "23514")
}
const login = async (id, role = "authenticated") => {
  await db.exec("reset role")
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
  await db.exec(`set role ${role}`)
}

try {
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    grant usage on schema public to anon, authenticated;
    create schema auth;
    grant usage on schema auth to anon, authenticated;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.profiles(id uuid primary key, is_admin boolean not null default false);
    create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
      select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
    $$;
    insert into public.profiles values ('${admin}', true), ('${otherAdmin}', true), ('${member}', false);
  `)
  const migration = await readFile(new URL("../migrations/0029_updates.sql", import.meta.url), "utf8")
  await db.exec(migration)
  await db.exec(migration)
  console.log("✓ Міграція застосовується повторно")

  await login(admin)
  const [draft] = await rows("insert into updates(title, content) values ('Чернетка', '') returning *")
  assert.equal(draft.author_id, admin)
  assert.equal(draft.status, "draft")
  await denied("insert into updates(title, status) values ('Без тексту', 'published')")
  await denied("update updates set author_id = $1 where id = $2", [otherAdmin, draft.id])
  await denied("update updates set published_at = now() where id = $1", [draft.id])

  await login("", "anon")
  assert.equal((await rows("select * from updates")).length, 0)
  await denied("insert into updates(title) values ('Стороння стаття')")
  await login(member)
  assert.equal((await rows("select * from updates")).length, 0)
  await denied("insert into updates(title) values ('Стороння стаття')")
  assert.equal((await rows("update updates set title = 'Злам' where id = $1 returning id", [draft.id])).length, 0)
  assert.equal((await rows("delete from updates where id = $1 returning id", [draft.id])).length, 0)
  console.log("✓ Гості й користувачі не бачать чернеток і не можуть керувати статтями")

  await login(otherAdmin)
  assert.equal((await rows("select * from updates")).length, 1)
  const [published] = await rows("update updates set title = 'Оновлення', content = 'Нові можливості', status = 'published' where id = $1 returning *, updated_at::text as version, published_at::text as publication", [draft.id])
  assert.ok(published.published_at)
  await login("", "anon")
  assert.equal((await rows("select * from updates")).length, 1)
  await login(member)
  assert.equal((await rows("select * from updates")).length, 1)
  assert.equal((await rows("update updates set title = 'Злам' where id = $1 returning id", [draft.id])).length, 0)
  assert.equal((await rows("delete from updates where id = $1 returning id", [draft.id])).length, 0)
  console.log("✓ Опубліковану статтю можуть читати всі; зміни дозволені лише адмінам")

  await login(admin)
  const [edited] = await rows("update updates set title = 'Зміни адміна' where id = $1 and updated_at = $2 returning updated_at::text as version", [draft.id, published.version])
  assert.ok(edited)
  assert.equal((await rows("update updates set title = 'Застарілі зміни' where id = $1 and updated_at = $2 returning id", [draft.id, published.version])).length, 0)
  assert.equal((await rows("delete from updates where id = $1 and updated_at = $2 returning id", [draft.id, published.version])).length, 0)
  await rows("update updates set status = 'draft' where id = $1", [draft.id])
  await login("", "anon")
  assert.equal((await rows("select * from updates where id = $1", [draft.id])).length, 0)
  await login(otherAdmin)
  const [republished] = await rows("update updates set status = 'published' where id = $1 returning published_at::text as publication", [draft.id])
  assert.equal(republished.publication, published.publication)
  assert.equal((await rows("delete from updates where id = $1 returning id", [draft.id])).length, 1)
  console.log("✓ Спільне редагування, захист від перезапису, зняття з публікації та видалення")
} finally {
  await db.close()
}

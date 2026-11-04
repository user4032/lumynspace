import Link from "next/link"
import { Suspense } from "react"
import { getSupabaseServerClient } from "@/lib/supabase/server"
export const metadata={title:"Мої скарги"}
async function Reports({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const search=await searchParams
  const client=await getSupabaseServerClient()
  const auth=client ? await client.auth.getClaims() : null
  const me=auth?.data?.claims?.sub
  if (!client || !me) return <p>Скарги доступні після входу.</p>
  const query=client.from("reports").select("id,target_type,target_id,reason,details,status,created_at,resolved_at").eq("reporter_id",me).order("created_at",{ascending:false}).limit(31)
  if (typeof search.before==="string" && Number.isFinite(Date.parse(search.before))) query.lt("created_at",search.before)
  const result=await query
  const statuses={open:"Очікує розгляду",reviewing:"На розгляді",resolved:"Розгляд завершено",dismissed:"Розглянуто: скаргу відхилено"}
  return <section className="space-y-4"><h2 className="text-lg font-semibold">Мої скарги</h2><p className="text-sm text-muted-foreground">Тут лише ваші звернення та їхній поточний статус. Якщо не згодні з рішенням, можна звернутися до підтримки.</p>
    {result.error ? <p>Не вдалося завантажити звернення. Спробуйте оновити сторінку.</p> : !result.data.length ? <p className="text-sm text-muted-foreground">Звернень поки немає.</p> : result.data.slice(0,30).map(report=><article key={report.id} className="space-y-2 rounded-xl border p-4 text-sm">
      <p className="font-medium">{statuses[report.status]}</p><p className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("uk-UA",{dateStyle:"medium",timeZone:"Europe/Kyiv"}).format(new Date(report.created_at))} · {report.target_type==="post" ? "Допис" : report.target_type==="profile" ? "Профіль" : "Контент"}</p>
      {report.details && <p className="whitespace-pre-wrap">{report.details}</p>}
      <p className="text-xs text-muted-foreground">Номер звернення: {report.id}</p>
      {report.target_type==="post" && <Link href={`/post/${report.target_id}`} className="text-xs underline">Відкрити допис, якщо він ще доступний</Link>}
    </article>)}
    {(result.data?.length ?? 0)>30 && <Link className="block text-sm underline" href={`/settings/reports?before=${encodeURIComponent(result.data![29].created_at)}`}>Старіші звернення</Link>}
    <Link href="/guidelines" className="block text-sm underline">Правила та порядок апеляції</Link>
  </section>
}
export default function ReportsPage(props:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {return <Suspense fallback={<p>Завантажуємо звернення…</p>}><Reports {...props}/></Suspense>}

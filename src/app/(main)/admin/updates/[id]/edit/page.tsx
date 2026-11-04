import { notFound } from "next/navigation"
import { requireAdmin } from "@/lib/admin"
import { UPDATE_ID } from "@/lib/updates"
import { UpdateEditor } from "@/components/updates/update-editor"

export default async function EditUpdatePage({ params }: PageProps<"/admin/updates/[id]/edit">) {
  const { supabase, userId } = await requireAdmin()
  const { id } = await params
  if (!UPDATE_ID.test(id)) notFound()
  const { data, error } = await supabase.from("updates").select("*").eq("id", id).maybeSingle()
  if (error) throw new Error("Не вдалося завантажити статтю. Спробуйте ще раз.")
  if (!data) notFound()
  return <UpdateEditor key={data.id} article={data} ownerId={userId} />
}

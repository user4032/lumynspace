import { requireAdmin } from "@/lib/admin"
import { UpdateEditor } from "@/components/updates/update-editor"

export default async function NewUpdatePage() {
  await requireAdmin()
  return <UpdateEditor />
}

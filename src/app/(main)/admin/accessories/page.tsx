import { requireAdmin } from "@/lib/admin"
import { AdminAccessoriesView } from "@/components/admin/accessories-view"

export default async function AdminAccessoriesPage() {
  await requireAdmin()
  return <AdminAccessoriesView />
}

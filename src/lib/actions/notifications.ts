"use server"

import type { Notification } from "@/types"
import { listNotifications } from "@/lib/queries"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getRecentNotifications(): Promise<Notification[]> {
  return listNotifications(3)
}

export async function getNotificationForToast(id: string): Promise<Notification | null> {
  if (!UUID_RE.test(id)) return null
  return (await listNotifications(1, id))[0] ?? null
}

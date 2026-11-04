"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { deleteAccount } from "@/lib/actions/viewer"
import { useMe, viewerActions } from "@/lib/viewer-store"

/** Confirm the username and queue server-side cleanup before signing out. */
export function DeleteAccountButton() {
  const me = useMe()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [handle, setHandle] = useState("")
  const [busy, setBusy] = useState(false)
  const matches = Boolean(me.username) && handle.trim().toLowerCase() === me.username

  const confirm = async () => {
    if (!matches) return
    setBusy(true)
    let res: Awaited<ReturnType<typeof deleteAccount>>
    try { res = await deleteAccount(handle) }
    catch { toast.error("Не вдалося підтвердити запит. Перевірте з’єднання та повторіть спробу."); return }
    finally { setBusy(false) }
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    viewerActions.reset()
    try {
      window.localStorage.removeItem("lumyn:viewer:live:v1")
    } catch {}
    setOpen(false)
    toast.success("Запит на видалення прийнято", { description: "Доступ до акаунта закрито. Сервер очистить дані й файли; у разі збою повторить спробу." })
    router.replace("/welcome")
    router.refresh()
  }

  return (
    <>
      <Button variant="destructive" size="sm" onClick={() => setOpen(true)}>
        Видалити акаунт
      </Button>
      <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Видалити акаунт назавжди?</DialogTitle>
            <DialogDescription>
              Після підтвердження доступ до акаунта закриється. Сервер видалить профіль, дописи, повідомлення та файли, включно з вкладеннями чатів. Відновити їх не вийде. Щоб підтвердити, введіть свій нік{" "}
              <span className="font-mono text-foreground">{me.username}</span>.
            </DialogDescription>
          </DialogHeader>
          <Input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder={me.username} autoComplete="off" aria-label="Нік для підтвердження" />
          <DialogFooter>
            <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
              Скасувати
            </Button>
            <Button variant="destructive" disabled={!matches || busy} onClick={confirm}>
              {busy && <Loader2 className="animate-spin" />} Видалити назавжди
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

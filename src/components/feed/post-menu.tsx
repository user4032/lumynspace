"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { Ban, EyeOff, ExternalLink, Flag, MoreHorizontal, Pencil, Quote, Trash2, User as UserIcon, Volume2, VolumeX } from "lucide-react"
import type { Post } from "@/types"
import { deletePost } from "@/lib/actions/posts"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ReportDialog } from "@/components/moderation/report-dialog"
import { useModeration } from "@/components/moderation/use-moderation"
import { useMe, useViewer } from "@/lib/viewer-store"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n/context"
import { PostDeleteDialog } from "./post-delete-dialog"

export function PostMenu({ post, className, onEdit }: { post: Post; className?: string; onEdit?: () => void }) {
  const [reportOpen, setReportOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting,setDeleting]=useState(false)
  const [deleteError,setDeleteError]=useState("")
  const triggerRef=useRef<HTMLButtonElement>(null)
  const openingDialog=useRef(false)
  const router = useRouter()
  const { t } = useI18n()
  const muted = useViewer((s) => s.muted.includes(post.author.id))
  const mod = useModeration()
  const meId = useMe().id
  const mine = post.author.id === meId
  const href = `/post/${post.id}`

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
          aria-label={t("post.menu.more")}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "-my-1 ml-auto inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-[opacity,background-color] outline-none group-hover/post:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 aria-expanded:opacity-100 max-md:opacity-100",
            className
          )}
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()} onCloseAutoFocus={event=>{if(openingDialog.current)event.preventDefault()}}>
          <DropdownMenuItem asChild>
            <Link href={href}>
              <ExternalLink /> {t("post.menu.open")}
            </Link>
          </DropdownMenuItem>

          <DropdownMenuItem onSelect={() => router.push(`/post/${post.id}?quote=1`)}>
            <Quote /> {t("post.menu.quote")}
          </DropdownMenuItem>

          {mine && (
            <>
              <DropdownMenuSeparator />
              {onEdit && (
                <DropdownMenuItem onSelect={onEdit}>
                  <Pencil /> {t("post.menu.edit")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem variant="destructive" onSelect={() => {openingDialog.current=true;setDeleteError("");setConfirmDelete(true)}}>
                <Trash2 /> {t("post.menu.delete")}
              </DropdownMenuItem>
            </>
          )}

          <DropdownMenuItem asChild>
            <Link href={`/${post.author.username}`}>
              <UserIcon /> {t("post.menu.profile", { username: post.author.username })}
            </Link>
          </DropdownMenuItem>

          {!mine && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => mod.hidePost(post.id)}>
                <EyeOff /> {t("post.menu.hide")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => mod.mute(post.author, !muted)}>
                {muted ? <Volume2 /> : <VolumeX />} {muted ? t("post.menu.unmute") : t("post.menu.mute")} @{post.author.username}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => mod.block(post.author)}>
                <Ban /> {t("post.menu.block")} @{post.author.username}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setReportOpen(true)}>
                <Flag /> {t("post.menu.report")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <PostDeleteDialog open={confirmDelete} pending={deleting} error={deleteError} returnFocusRef={triggerRef}
        onOpenChange={open=>{setConfirmDelete(open);if(!open)openingDialog.current=false}}
        title={t("post.menu.deleteTitle")} description={t("post.menu.deleteBody")}
        cancelLabel={t("common.cancel")} deleteLabel={t("post.menu.delete")}
        onConfirm={async()=>{
          setDeleting(true);setDeleteError("")
          try {
            const result=await deletePost(post.id)
            if(!result.ok){setDeleteError(result.error);return}
            openingDialog.current=false;setConfirmDelete(false);location.reload()
          } catch {setDeleteError("Не вдалося видалити допис. Спробуйте ще раз.")}
          finally {setDeleting(false)}
        }}/>

      {reportOpen && (
        <ReportDialog
          open={reportOpen}
          onOpenChange={setReportOpen}
          targetType="post"
          targetId={post.id}
          subject={t("post.menu.reportSubject", { username: post.author.username })}
        />
      )}
    </>
  )
}

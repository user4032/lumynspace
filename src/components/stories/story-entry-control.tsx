"use client"

import type { ReactNode } from "react"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { Hint } from "@/components/ui/tooltip"

/** Separate sibling buttons keep the avatar and create action valid HTML. */
export function StoryEntryControl({ children, hasStory, storyCount, onOpen, onCreate, className }: {
  children: ReactNode; hasStory: boolean; storyCount: number; onOpen: () => void; onCreate: () => void; className?: string
}) {
  return <div className={cn("group relative shrink-0", className)}>
    <Hint content={hasStory ? "Додати історію / Переглянути" : "Додати історію"}><button
      type="button"
      aria-label={hasStory ? "Додати або переглянути історії" : "Додати історію"}
      onClick={onOpen}
      className="block rounded-full outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-95"
    >
      <span className={cn("grid size-8 place-items-center rounded-full", hasStory && "bg-[conic-gradient(var(--brand),var(--glow),var(--brand))] p-[2px]")}>
        <span className={cn("grid size-full place-items-center rounded-full", hasStory && "bg-background p-[1.5px]")}>{children}</span>
      </span>
      {hasStory && <span className="absolute -top-0.5 -right-0.5 grid min-w-[16px] h-[16px] place-items-center rounded-full border-2 border-background bg-glow px-1 text-[9px] font-semibold text-black tabular-nums">{storyCount}</span>}
    </button></Hint>
    <button
      type="button"
      aria-label="Додати історію"
      onClick={onCreate}
      className="absolute -right-0.5 -bottom-0.5 grid size-[15px] place-items-center rounded-full border-2 border-background bg-brand text-brand-foreground shadow-[0_0_0_4px_color-mix(in_oklab,var(--brand)_12%,transparent)] transition-transform group-hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    ><Plus className="size-2.5" strokeWidth={3.5} /></button>
  </div>
}

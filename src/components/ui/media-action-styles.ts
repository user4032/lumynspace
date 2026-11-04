export const mediaActionStyles = {
  button: "group/media-action inline-flex w-16 shrink-0 flex-col items-center gap-1.5 rounded-2xl text-white outline-none touch-manipulation focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  circle: "relative grid size-12 shrink-0 place-items-center rounded-full border border-white/20 bg-zinc-800/85 shadow-lg shadow-black/25 backdrop-blur-md transition-[background-color,border-color,transform] duration-150 group-hover/media-action:bg-zinc-700/90 group-active/media-action:scale-95 group-aria-expanded/media-action:bg-zinc-700/95 motion-reduce:transition-none",
  caption: "h-4 max-w-full text-center text-xs font-semibold leading-4 tabular-nums text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]",
} as const

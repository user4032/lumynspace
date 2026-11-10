import { cn } from "@/lib/utils"

export function TypingIndicator({ className, label }: { className?: string; label: string }) {
  return <div className={cn("chat-bubble bubble-in chat-typing-bubble",className)} role="status" aria-label={label}>
    <span className="chat-typing-dots" aria-hidden>{[0,1,2].map(index=><span key={index} style={{animationDelay:`${index*.15}s`}}/>)}</span>
  </div>
}

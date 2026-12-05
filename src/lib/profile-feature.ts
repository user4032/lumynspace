import type { ProfileFeature } from "@/types/database"
import { articlePlainText } from "@/lib/article-markdown"

export type ProfileFeatureItem = ProfileFeature & { title: string }

export function profilePostFeature(post: { id: string; content: string }): ProfileFeatureItem {
  const text = articlePlainText(post.content).trim().replace(/\s+/g, " ")
  return { kind: "post", id: post.id, title: text.length > 100 ? `${text.slice(0, 100)}…` : text }
}

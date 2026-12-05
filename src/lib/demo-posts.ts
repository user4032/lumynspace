import type { Post } from "@/types"
import { getPost, users } from "@/lib/mock-data"

const olena = users[1], maksym = users[2], daria = users[7]
const photo = getPost("p1")
const base: Omit<Post, "id" | "author" | "content" | "media"> = {
  createdAt: "2026-11-23T12:00:00Z", lights: 12, lit: false, replies: 0, reposts: 0,
  reposted: false, mode: "permanent", audience: "public",
}

export const demoFeedPosts: Post[] = [
  { ...base, id: "demo-photo", author: olena, content: "Вечір у місті. Зловила останні хвилини сонця між будинками.", media: photo?.media ?? [] },
  { ...base, id: "demo-audio", author: maksym, content: "Короткий музичний ескіз для вечірньої прогулянки.", media: [{ type: "audio", url: "/mock/demo-track.wav", name: "Вечірній ескіз", mime: "audio/wav" }] },
  { ...base, id: "demo-text", author: daria, content: "Показую першу версію проєкту. Буду рада почути, що варто спростити.", media: [] },
]

export const demoClips: Post[] = [{
  ...base, id: "demo-city-clip", author: olena, content: "Місто перед заходом сонця.", replies: 3,
  media: [{ type: "video", url: "/mock/demo-clip.webm", mime: "video/webm", width: 360, height: 640 }],
}]

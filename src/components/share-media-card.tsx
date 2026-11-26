/* eslint-disable @next/next/no-img-element -- ImageResponse renders this component with Satori. */
import type { ShareCard } from "@/lib/share-card"
import { formatCount, plural } from "@/lib/format"
import { EmojiText } from "@/components/emoji-text"

export function ShareMediaCard({ card, story }: { card: ShareCard; story: boolean }) {
  const media = card.media
  const width = story ? 936 : 440, height = story ? 540 : 390
  const textLimit = story ? 240 : media ? 160 : 280
  const text = card.text.length > textLimit ? `${card.text.slice(0, textLimit)}…` : card.text
  const emojiSize = story ? 46 : 40
  return <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: story ? 72 : 48, background: "#060606", color: "#f4f4f4", fontFamily: "Geist" }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 24, color: "#9a9a9a" }}><span style={{ display: "flex", gap: 12, alignItems: "center", color: "#f4f4f4", fontWeight: 600 }}><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.25C13.03 7.7 16.1 10.93 22.25 12C16.1 13.07 13.03 16.3 12 22.75C10.97 16.3 7.9 13.07 1.75 12C7.9 10.93 10.97 7.7 12 1.25Z"/></svg>Lumyn</span><span>{card.site}</span></div>
    <div style={{ display: "flex", flex: 1, gap: story ? 40 : 48, flexDirection: story ? "column" : "row", alignItems: media ? "center" : "stretch", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", width: story || !media ? "100%" : 616, gap: story ? 32 : 28, justifyContent: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {card.avatar ? <img src={card.avatar} alt="" width={56} height={56} style={{ borderRadius: 28, objectFit: "cover" }}/> : <div style={{ display: "flex", width: 56, height: 56, borderRadius: 28, background: `linear-gradient(135deg, ${card.accent}, #111114)`, boxShadow: `0 0 24px ${card.accent}66` }}/>}
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: story ? 36 : 28, fontWeight: 600 }}>{card.name.slice(0, 40)}</span><span style={{ fontSize: 21, color: "#999" }}>@{card.handle}</span></div>
        </div>
        <div style={{ display: "flex", fontSize: story ? 44 : 38, lineHeight: 1.25 }}><EmojiText text={text} size={emojiSize}/></div>
        <div style={{ display: "flex", gap: 16, fontSize: 18, color: "#999" }}>
          <span>{formatCount(card.lights)} {plural(card.lights, ["світло", "світла", "світла"])}</span>
          <span>{formatCount(card.replies)} {plural(card.replies, ["відповідь", "відповіді", "відповідей"])}</span>
          <span>{formatCount(card.reposts)} {plural(card.reposts, ["репост", "репости", "репостів"])}</span>
          <span>{formatCount(card.views)} {plural(card.views, ["перегляд", "перегляди", "переглядів"])}</span>
        </div>
      </div>
      {media && <div style={{ display: "flex", flexShrink: 0, width, height, position: "relative", overflow: "hidden", borderRadius: 24, background: "#171717", border: "1px solid #ffffff20", alignItems: "center", justifyContent: "center" }}>
        {media.image && <img src={media.image} width={width} height={height} alt="" style={{ width, height, objectFit: "cover" }}/>}
        {media.kind === "video" && <div style={{ display: "flex", position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}><div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 76, height: 76, borderRadius: 38, background: "#0009" }}><svg width="32" height="32" viewBox="0 0 24 24" fill="white"><path d="M7 4v16l14-8z"/></svg></div></div>}
        {media.count > 1 && <span style={{ display: "flex", position: "absolute", right: 16, bottom: 16, padding: "8px 14px", borderRadius: 12, background: "#000b", color: "#fff", fontSize: 23 }}>+{media.count - 1}</span>}
        {!media.image && media.kind === "image" && <span style={{ color: "#aaa", fontSize: 26 }}>Фото в дописі</span>}
      </div>}
    </div>
    <div style={{ display: "flex", fontSize: 20, color: "#777" }}>Допис у Lumyn</div>
  </div>
}

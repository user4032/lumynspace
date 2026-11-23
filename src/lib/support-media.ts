import { DEFAULT_LOCALE, INTL_LOCALES, type Locale } from "./i18n/config"
import { translate } from "./i18n/translate"

export const SUPPORT_MEDIA = { maxFiles: 5, maxFileBytes: 8 * 1024 * 1024, maxTotalBytes: 12 * 1024 * 1024 } as const
export const SUPPORT_MEDIA_ACCEPT = ".jpg,.jpeg,.png,.gif,.webp,.avif,.heic,.heif,.mp4,.mov,.webm,.mp3,.m4a,.ogg,.wav"
export const SUPPORT_MEDIA_HELP = "До 5 фото, відео або аудіо. До 8 МБ на файл і 12 МБ разом."

export function supportMediaHelp(locale: Locale = DEFAULT_LOCALE) {
  return translate(locale, "support.media.help")
}

export function supportFileError(file: { name: string; size: number }, locale: Locale = DEFAULT_LOCALE) {
  if (!/\.(jpe?g|png|gif|webp|avif|heic|heif|mp4|mov|webm|mp3|m4a|ogg|wav)$/i.test(file.name)) return translate(locale, "support.media.type")
  if (!file.size) return translate(locale, "support.media.empty")
  if (file.size > SUPPORT_MEDIA.maxFileBytes) return translate(locale, "support.media.tooBig")
  return null
}

export function formatSupportBytes(size: number, locale: Locale = DEFAULT_LOCALE) {
  return size >= 1024 * 1024
    ? `${(size / 1024 / 1024).toLocaleString(INTL_LOCALES[locale], { maximumFractionDigits: 1 })} ${translate(locale, "support.media.mb")}`
    : `${Math.max(1, Math.round(size / 1024))} ${translate(locale, "support.media.kb")}`
}

export function inspectSupportMedia(data: Uint8Array, declaredType: string): { mime: string; extension: string } | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...data.subarray(start, end))
  const starts = (...bytes: number[]) => bytes.every((byte, index) => data[index] === byte)
  if (starts(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", extension: "jpg" }
  if (starts(0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10)) return { mime: "image/png", extension: "png" }
  if (["GIF87a", "GIF89a"].includes(ascii(0, 6))) return { mime: "image/gif", extension: "gif" }
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", extension: "webp" }
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return { mime: "audio/wav", extension: "wav" }
  if (ascii(0, 4) === "OggS") return { mime: "audio/ogg", extension: "ogg" }
  if (ascii(0, 3) === "ID3" || (data.length > 3 && data[0] === 0xff && (data[1] & 0xe0) === 0xe0 && (data[1] & 0x18) !== 0x08)) return { mime: "audio/mpeg", extension: "mp3" }
  if (starts(0x1a, 0x45, 0xdf, 0xa3) && ascii(4, Math.min(4096, data.length)).includes("webm")) return { mime: "video/webm", extension: "webm" }
  if (data.length >= 16 && ascii(4, 8) === "ftyp") {
    const brands = ascii(8, Math.min(64, data.length))
    if (/avif|avis/.test(brands)) return { mime: "image/avif", extension: "avif" }
    if (/heic|heix|hevc|hevx|mif1|msf1/.test(brands)) return { mime: "image/heic", extension: "heic" }
    if (brands.startsWith("qt  ")) return { mime: "video/quicktime", extension: "mov" }
    if (/M4A |M4B |f4a /.test(brands) || (/isom|iso2|mp41|mp42/.test(brands) && declaredType === "audio/mp4")) return { mime: "audio/mp4", extension: "m4a" }
    if (/isom|iso2|mp41|mp42|avc1|M4V |MSNV|dash/.test(brands)) return { mime: "video/mp4", extension: "mp4" }
  }
  return null
}

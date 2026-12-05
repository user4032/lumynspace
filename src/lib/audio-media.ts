const extensions: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/ogg",
}

export const AUDIO_TYPES = Object.values(extensions).filter((value, index, all) => all.indexOf(value) === index)
export const AUDIO_ACCEPT = [...AUDIO_TYPES, ...Object.keys(extensions).map(ext => `.${ext}`)].join(",")

export function audioMime(type?: string, name?: string) {
  const mime = type?.split(";", 1)[0].trim().toLowerCase()
  if (mime === "audio/x-m4a") return "audio/mp4"
  if (mime === "audio/x-wav" || mime === "audio/wave") return "audio/wav"
  if (mime && AUDIO_TYPES.includes(mime)) return mime
  if (!mime || ["application/octet-stream", "application/ogg"].includes(mime)) {
    const ext = name?.split(".").at(-1)?.toLowerCase()
    return ext ? extensions[ext] : undefined
  }
}

export function audioTitle(name: string) {
  return name.replace(/\.[a-z\d]{2,5}$/i, "").trim().slice(0, 100)
}

/** Multipart uploads use the Blob's MIME, even when contentType is supplied. */
export function audioUploadBody(file: File, mime: string): Blob {
  return file.type === mime ? file : file.slice(0, file.size, mime)
}

export function audioExtension(mime: string) {
  return Object.keys(extensions).find(ext => extensions[ext] === mime) ?? "mp3"
}

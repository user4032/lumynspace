/** Browsers sometimes leave the MIME type empty for a GIF selected from Files. */
export function gifMime(type?: string, name?: string) {
  const mime = type?.split(";", 1)[0].trim().toLowerCase()
  return mime === "image/gif" || ((!mime || mime === "application/octet-stream") && /\.gif(?:[?#]|$)/i.test(name ?? ""))
    ? "image/gif" : undefined
}

export function normalizeGifFile(file: File) {
  return gifMime(file.type, file.name) && file.type !== "image/gif"
    ? new File([file], file.name, { type: "image/gif", lastModified: file.lastModified })
    : file
}

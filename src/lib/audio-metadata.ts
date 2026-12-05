import { audioTitle } from "./audio-media"

/** Read the file's own artwork without sending it to a metadata service. */
export async function readAudioMetadata(file: File) {
  const fallback = { title: audioTitle(file.name) || "Аудіо", artist: undefined as string | undefined, cover: undefined as File | undefined }
  try {
    const { parseBlob, selectCover } = await import("music-metadata")
    const { common } = await parseBlob(file, { duration: false, skipPostHeaders: true })
    const picture = selectCover(common.picture)
    const mime = picture?.format.toLowerCase().replace("image/jpg", "image/jpeg")
    const extension = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : undefined
    const cover = picture && extension && picture.data.length <= 5 * 1024 * 1024
      ? new File([new Uint8Array(picture.data)], `cover.${extension}`, { type: mime })
      : undefined
    return { title: common.title?.trim().slice(0, 100) || fallback.title, artist: (common.artist || common.albumArtist)?.trim().slice(0, 100) || undefined, cover }
  } catch {
    // Missing or damaged tags must never prevent uploading the audio itself.
    return fallback
  }
}

import type { Metadata } from "next"
import { MediaStorage } from "@/components/settings/media-storage"
export const metadata: Metadata = { title:"Дані та кеш" }
export default function StoragePage(){return <MediaStorage/>}

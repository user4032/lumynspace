import {pageMeta} from "@/lib/seo"
import {DownloadView} from "@/components/download-view"
export const metadata=pageMeta("Завантажити Lumyn","Застосунок Lumyn для Windows: окреме вікно, ваші дописи й розмови поруч на робочому столі.","/download")
export default function DownloadPage(){return <DownloadView/>}

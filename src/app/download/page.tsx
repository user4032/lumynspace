import { pageMeta } from "@/lib/seo"
import { DownloadView } from "@/components/download-view"
import { getT } from "@/lib/i18n/server"

export async function generateMetadata() {
  const { t, locale } = await getT()
  return pageMeta(t("download.metaTitle"), t("download.metaDescription"), "/download", locale)
}

export default function DownloadPage() {
  return <DownloadView />
}

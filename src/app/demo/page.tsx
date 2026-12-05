import type { Metadata } from "next"
import { DemoFeed } from "@/components/landing/demo-feed"
import { PublicAccountProvider } from "@/components/public-account"

export const metadata: Metadata = { title: "Демо Lumyn", description: "Спробуйте світло й керування стрічкою без реєстрації." }
export default function DemoPage() { return <PublicAccountProvider><DemoFeed /></PublicAccountProvider> }

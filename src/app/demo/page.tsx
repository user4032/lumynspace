import type { Metadata } from "next"
import { DemoFeed } from "@/components/landing/demo-feed"

export const metadata: Metadata = { title: "Демо Lumyn", description: "Спробуйте світло й керування стрічкою без реєстрації." }
export default function DemoPage() { return <DemoFeed /> }

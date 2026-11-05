import type { Metadata } from "next"
import { DeviceSessions } from "@/components/settings/device-sessions"
export const metadata: Metadata = { title:"Пристрої та сесії" }
export default function DevicesPage(){return <DeviceSessions/>}

import {Suspense} from "react"
import type {Metadata} from "next"
import {DeviceLinkApproval} from "@/components/auth/device-link-approval"
export const metadata:Metadata={title:"Підключення пристрою",robots:{index:false,follow:false}}
export default function DeviceLinkPage(){return <main className="grid min-h-dvh place-items-center bg-background px-5 py-12"><Suspense fallback={<p className="text-sm text-muted-foreground">Перевіряємо запит…</p>}><DeviceLinkApproval/></Suspense></main>}

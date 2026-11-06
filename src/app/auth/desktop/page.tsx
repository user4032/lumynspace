import type {Metadata} from "next"
import {DesktopComplete} from "@/components/auth/desktop-complete"
export const metadata:Metadata={title:"Вхід у застосунок",robots:{index:false,follow:false}}
export default function DesktopAuthPage(){return <DesktopComplete/>}

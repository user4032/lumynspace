import { createLucideIcon } from "lucide-react"

export const MessagesNavIcon = createLucideIcon({ name: "lumyn-messages", node: [
  ["path", { d: "M7 4.5h10a4 4 0 0 1 4 4V14a4 4 0 0 1-4 4h-6l-4.5 3v-3A4 4 0 0 1 3 14V8.5a4 4 0 0 1 4-4Z", fill: "currentColor", fillOpacity: .08, strokeLinejoin: "round" }],
  ["circle", { cx: 8, cy: 11.25, r: .85, fill: "currentColor", stroke: "none" }],
  ["circle", { cx: 12, cy: 11.25, r: .85, fill: "currentColor", stroke: "none" }],
  ["circle", { cx: 16, cy: 11.25, r: .85, fill: "currentColor", stroke: "none" }],
] })

export const UpdatesNavIcon = createLucideIcon({ name: "lumyn-updates", node: [
  ["path", { d: "M7 3.5h11a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z", fill: "currentColor", fillOpacity: .08 }],
  ["path", { d: "M5 7H3.5v12a3 3 0 0 0 3 3H16", strokeLinecap: "round", strokeLinejoin: "round" }],
  ["path", { d: "M9 8h7M9 12h7M9 16h4", strokeLinecap: "round" }],
] })

export const SupportNavIcon = createLucideIcon({ name: "lumyn-support", node: [
  ["path", { d: "M4 13v-2a8 8 0 0 1 16 0v5a4 4 0 0 1-4 4h-2", strokeLinecap: "round" }],
  ["rect", { x: 3, y: 10, width: 4, height: 7, rx: 2, fill: "currentColor", fillOpacity: .12 }],
  ["rect", { x: 17, y: 10, width: 4, height: 7, rx: 2, fill: "currentColor", fillOpacity: .12 }],
  ["path", { d: "M11 20h3", strokeLinecap: "round", strokeWidth: 3 }],
] })

export const DraftsNavIcon = createLucideIcon({ name: "lumyn-drafts", node: [
  ["path", { d: "M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6", strokeLinecap: "round", strokeLinejoin: "round" }],
  ["path", { d: "m11 12 7.1-7.1a1.6 1.6 0 0 1 2.3 2.3L13.3 14.3 10 15l1-3Z", fill: "currentColor", fillOpacity: .12, strokeLinejoin: "round" }],
  ["path", { d: "m16.5 6.5 2.3 2.3M7 17h6", strokeLinecap: "round" }],
] })

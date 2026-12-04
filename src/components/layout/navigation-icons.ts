import { createLucideIcon } from "lucide-react"

export const HomeNavIcon = createLucideIcon({ name: "lumyn-home", node: [
  ["path", { key: "shape-1", fill: "currentColor", stroke: "none", d: "M2.8 10.2a3 3 0 0 1 1.1-2.3l6.1-5a3.2 3.2 0 0 1 4 0l6.1 5a3 3 0 0 1 1.1 2.3v8.6a2.5 2.5 0 0 1-2.5 2.5H15v-5.1a3 3 0 0 0-6 0v5.1H5.3a2.5 2.5 0 0 1-2.5-2.5z" }],
] })

export const ClipsNavIcon = createLucideIcon({ name: "lumyn-clips", node: [
  ["path", { key: "shape-2", fill: "currentColor", stroke: "none", d: "M6 3h12a1 1 0 0 1 0 2H6a1 1 0 0 1 0-2Z" }],
  ["path", { key: "shape-3", fill: "currentColor", stroke: "none", fillRule: "evenodd", d: "M6.5 7h11A4.5 4.5 0 0 1 22 11.5v5a4.5 4.5 0 0 1-4.5 4.5h-11A4.5 4.5 0 0 1 2 16.5v-5A4.5 4.5 0 0 1 6.5 7Zm4 3.5v7l5.5-3.5z" }],
] })

export const ExploreNavIcon = createLucideIcon({ name: "lumyn-explore", node: [
  ["path", { key: "shape-4", fill: "currentColor", stroke: "none", fillRule: "evenodd", d: "M12 1.8a10.2 10.2 0 1 1 0 20.4 10.2 10.2 0 0 1 0-20.4Zm5.5 4.7-7.9 3.1-3.1 7.9 7.9-3.1zM12 10.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Z" }],
] })

export const ChatNavIcon = createLucideIcon({ name: "lumyn-chat", node: [
  ["path", { key: "shape-5", fill: "currentColor", stroke: "none", fillRule: "evenodd", d: "M8 3h8a6 6 0 0 1 6 6v5a6 6 0 0 1-6 6h-5.8l-5 2.5a.8.8 0 0 1-1.2-.7v-3.5A6 6 0 0 1 2 14V9a6 6 0 0 1 6-6Zm-.5 6a1 1 0 0 0 0 2h9a1 1 0 0 0 0-2Zm0 4a1 1 0 0 0 0 2h5a1 1 0 0 0 0-2Z" }],
] })

export const ProfileNavIcon = createLucideIcon({ name: "lumyn-profile", node: [
  ["circle", { key: "shape-6", cx: 12, cy: 7.3, r: 4.4, fill: "currentColor", stroke: "none" }],
  ["path", { key: "shape-7", fill: "currentColor", stroke: "none", d: "M3.7 19.1c.6-4.4 4.4-6.1 8.3-6.1s7.7 1.7 8.3 6.1c.2 1.3-.8 2.1-2 2.1H5.7c-1.2 0-2.2-.8-2-2.1Z" }],
] })

function filledNavIcon(name: string, d: string) {
  return createLucideIcon({ name, node: [["path", { key: "shape-8", d, fill: "currentColor", fillRule: "evenodd", stroke: "none" }]] })
}

export const ProjectsNavIcon = filledNavIcon("lumyn-projects", "M3 7a3 3 0 0 1 3-3h4.1c.8 0 1.5.3 2.1.9L13.4 6H18a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7Zm5 4a1 1 0 0 0-1 1v4a1 1 0 1 0 2 0v-4a1 1 0 0 0-1-1Zm4-2a1 1 0 0 0-1 1v6a1 1 0 1 0 2 0v-6a1 1 0 0 0-1-1Zm4 3a1 1 0 0 0-1 1v3a1 1 0 1 0 2 0v-3a1 1 0 0 0-1-1Z")
export const DraftsNavIcon = filledNavIcon("lumyn-drafts", "M5.5 3A2.5 2.5 0 0 0 3 5.5v13A2.5 2.5 0 0 0 5.5 21h12a2.5 2.5 0 0 0 2.5-2.5v-7l-5.7 5.7a2 2 0 0 1-1 .5l-3.6.6a1 1 0 0 1-1.1-1.2l.7-3.5a2 2 0 0 1 .5-1l8.1-8.2a2.5 2.5 0 0 0-1.7-1.4H5.5ZM18.5 5.8a1.9 1.9 0 0 1 2.7 2.7l-7.9 7.9-2.9.6.6-2.9 7.5-8.3Z")
export const CommunitiesNavIcon = filledNavIcon("lumyn-communities", "M3.8 7.5a3.6 3.6 0 1 1 7.2 0 3.6 3.6 0 0 1-7.2 0Zm9.7 1a3 3 0 1 1 6 0 3 3 0 0 1-6 0ZM1.8 18c0-3.1 2.7-5.3 5.6-5.3s5.8 2.2 5.8 5.3v.6a1.2 1.2 0 0 1-1.2 1.2H3a1.2 1.2 0 0 1-1.2-1.2V18Zm12.2-4.1a5 5 0 0 1 8.2 3.8v.8a1.2 1.2 0 0 1-1.2 1.2h-6.2a3 3 0 0 0 .2-1.1V18c0-1.6-.4-2.9-1-4.1Z")
export const BookmarksNavIcon = filledNavIcon("lumyn-bookmarks", "M7 3a2.5 2.5 0 0 0-2.5 2.5v14.1c0 1 1.1 1.6 1.9 1l5.6-3.8 5.6 3.8c.8.6 1.9 0 1.9-1V5.5A2.5 2.5 0 0 0 17 3H7Z")
export const UpdatesNavIcon = filledNavIcon("lumyn-updates", "M7 3h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 4a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2H9Zm0 4a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2H9Zm0 4a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2H9ZM2.5 6a.8.8 0 0 1 .8.8v11.6A3.2 3.2 0 0 0 6.5 21H18a.8.8 0 0 1 0 1.5H6.5A4.7 4.7 0 0 1 1.8 18V6.8c0-.5.3-.8.7-.8Z")
export const NotificationsNavIcon = filledNavIcon("lumyn-notifications", "M12 2a6 6 0 0 0-6 6v3c0 1.7-.6 3.1-1.8 4.4A1.5 1.5 0 0 0 5.3 18h13.4a1.5 1.5 0 0 0 1.1-2.6A6 6 0 0 1 18 11V8a6 6 0 0 0-6-6Zm-2.8 18a3 3 0 0 0 5.6 0H9.2Z")
export const SettingsNavIcon = filledNavIcon("lumyn-settings", "M10.3 2.5h3.4l.7 2.5 1.3.7 2.5-.6 1.8 1.8-.6 2.5.7 1.3 2.4.7v2.6l-2.4.7-.7 1.3.6 2.5-1.8 1.8-2.5-.6-1.3.7-.7 2.1h-3.4l-.7-2.1-1.3-.7-2.5.6-1.8-1.8.6-2.5-.7-1.3-2.4-.7v-2.6l2.4-.7.7-1.3-.6-2.5 1.8-1.8 2.5.6 1.3-.7.7-2.5Zm1.7 6a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4Z")
export const SupportNavIcon = filledNavIcon("lumyn-support", "M12 2a9 9 0 0 0-9 9v4a3 3 0 0 0 3 3h.7c1 0 1.8-.8 1.8-1.8v-4.4c0-1-.8-1.8-1.8-1.8H5a7 7 0 0 1 14 0h-1.7c-1 0-1.8.8-1.8 1.8v4.4c0 1 .8 1.8 1.8 1.8h.6a3 3 0 0 1-2.6 1.5H13a1 1 0 0 0 0 2h2.3a5.7 5.7 0 0 0 5.7-5.7V11a9 9 0 0 0-9-9Z")

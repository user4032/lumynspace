"use client"

import { createContext, useContext, useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { EMPTY_PUBLIC_ACCOUNT, observePublicAccount, type PublicAccount } from "@/lib/public-account"
import { useT } from "@/lib/i18n/context"
import { Button } from "./ui/button"
import { AccountMenu } from "./layout/account-menu"

export const PublicAccountContext = createContext<PublicAccount>(EMPTY_PUBLIC_ACCOUNT)
export const usePublicAccount = () => useContext(PublicAccountContext)

export function PublicAccountProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState(EMPTY_PUBLIC_ACCOUNT)
  useEffect(() => {
    const client = getSupabaseBrowserClient()
    if (client) return observePublicAccount(client, setAccount)
    queueMicrotask(() => setAccount({ status: "guest", user: null, email: "" }))
  }, [])
  return <PublicAccountContext.Provider value={account}>{children}</PublicAccountContext.Provider>
}

export function ReturnToApp() {
  const account = usePublicAccount()
  const t = useT()
  if (account.status !== "signed-in") return null
  return <Button asChild variant="outline" size="sm" className="group/return shrink-0 rounded-full">
    <Link href="/" aria-label={t("pub.returnLong")}><ArrowLeft className="transition-transform group-hover/return:-translate-x-1 motion-reduce:transition-none motion-reduce:group-hover/return:translate-x-0" /><span className="hidden min-[1100px]:inline">{t("pub.returnLong")}</span><span className="min-[1100px]:hidden">{t("pub.returnShort")}</span></Link>
  </Button>
}

export function PublicAccountMenu() {
  const { status, user } = usePublicAccount()
  return status === "signed-in" && user ? <AccountMenu user={user} showName /> : status === "loading" ? <span className="public-account-loading" aria-hidden="true"/> : null
}

export function TryLumynButton() {
  const t = useT()
  return <Button asChild size="lg" className="group/try rounded-full px-6 transition-[background-color,color,box-shadow,transform,translate] duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none">
    <Link href="/welcome">{t("pub.try")} <ArrowRight className="size-4 transition-transform duration-200 group-hover/try:translate-x-1.5 motion-reduce:transition-none motion-reduce:group-hover/try:translate-x-0" /></Link>
  </Button>
}

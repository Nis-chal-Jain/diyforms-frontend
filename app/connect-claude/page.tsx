"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { ConnectClaudeView } from "@/components/connect-claude/connect-claude-view"
import { LandingPage } from "@/components/landing/landing-page"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/contexts/auth-provider"

export default function ConnectClaudePage() {
  const router = useRouter()
  const { isAuthenticated, isLoading } = useAuth()

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/")
    }
  }, [isAuthenticated, isLoading, router])

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-8">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (!isAuthenticated) return <LandingPage />

  return <ConnectClaudeView />
}

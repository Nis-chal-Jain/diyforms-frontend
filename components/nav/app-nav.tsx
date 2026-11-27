"use client"

import Link from "next/link"

import { Button } from "@/components/ui/button"

export function AppNavLinks() {
  return (
    <nav className="flex items-center gap-1" aria-label="Main navigation">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/">Forms</Link>
      </Button>
      <Button variant="ghost" size="sm" asChild>
        <Link href="/responses">Responses</Link>
      </Button>
      <Button variant="ghost" size="sm" asChild>
        <Link href="/connect-claude">Connect Claude</Link>
      </Button>
    </nav>
  )
}

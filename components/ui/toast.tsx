"use client"

import { useEffect } from "react"
import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export function Toast({
  message,
  onDismiss,
}: {
  message: string | null
  onDismiss: () => void
}) {
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(onDismiss, 7000)
    return () => clearTimeout(timer)
  }, [message, onDismiss])

  if (!message) return null

  return (
    <div
      role="alert"
      className="fixed right-4 bottom-4 z-[60] flex max-w-[calc(100%-2rem)] items-start gap-3 rounded-lg border border-destructive/30 bg-background px-4 py-3 text-sm text-destructive shadow-lg sm:max-w-sm"
    >
      <span className="flex-1 whitespace-pre-wrap">{message}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onDismiss}
        aria-label="Dismiss message"
      >
        <XIcon />
      </Button>
    </div>
  )
}

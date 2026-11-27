"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  KeyRoundIcon,
  Loader2Icon,
  Trash2Icon,
} from "lucide-react"

import { AppNavLinks } from "@/components/nav/app-nav"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Toast } from "@/components/ui/toast"
import {
  ApiRequestError,
  checkVerified,
  createConnectorToken,
  fetchConnectorTokens,
  revokeConnectorToken,
} from "@/lib/api"
import type {
  ConnectorToken,
  NewConnectorToken,
} from "@/types/connector-token"

const PROMPTS = [
  "Create a vendor onboarding form for an Indian software company: company name, GSTIN, bank details, contact person",
  "Create a customer feedback form with a 1 to 5 rating, a comment box, and an optional email",
  "Read the responses to my latest form and suggest three follow-up questions",
]

const STEPS = [
  "Open Claude and go to Settings.",
  "Open Connectors and choose Add custom connector.",
  "Paste the connector URL you generated and save it.",
  "Enable the connector in a chat, then ask Claude to create a form.",
  "Come back here to review, edit and publish the draft.",
]

function formatDate(iso?: string | null) {
  if (!iso) return "Never"
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function errorMessage(err: unknown, fallback: string) {
  return err instanceof ApiRequestError ? err.message : fallback
}

export function ConnectClaudeView() {
  const [tokens, setTokens] = useState<ConnectorToken[]>([])
  const [loading, setLoading] = useState(true)
  const [verified, setVerified] = useState<boolean | null>(null)
  const [name, setName] = useState("")
  const [generating, setGenerating] = useState(false)
  const [newToken, setNewToken] = useState<NewConnectorToken | null>(null)
  const [copiedUrl, setCopiedUrl] = useState(false)
  const [copiedPrompt, setCopiedPrompt] = useState<number | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<ConnectorToken | null>(null)
  const [revoking, setRevoking] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const dismissToast = useCallback(() => setToast(null), [])

  const loadTokens = useCallback(async () => {
    try {
      setTokens(await fetchConnectorTokens())
    } catch (err) {
      setToast(errorMessage(err, "Could not load connector tokens."))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTokens()
    void checkVerified()
      .then(setVerified)
      .catch((err) => setToast(errorMessage(err, "Could not check verification status.")))
  }, [loadTokens])

  async function copyText(text: string, onCopied: () => void) {
    try {
      await navigator.clipboard.writeText(text)
      onCopied()
    } catch {
      setToast("Could not copy automatically. Please select and copy the text.")
    }
  }

  async function handleGenerate() {
    setToast(null)
    setGenerating(true)
    try {
      const isVerified = await checkVerified()
      setVerified(isVerified)
      if (!isVerified) return

      const created = await createConnectorToken(name)
      // The raw token/mcpUrl live only in this state until the modal is closed.
      setNewToken(created)
      setName("")
      setCopiedUrl(false)
      await loadTokens()
    } catch (err) {
      if (err instanceof ApiRequestError && err.statusCode === 403) {
        setVerified(false)
      }
      setToast(errorMessage(err, "Could not create a connector token."))
    } finally {
      setGenerating(false)
    }
  }

  function closeTokenModal(open: boolean) {
    if (open) return
    setNewToken(null)
    setCopiedUrl(false)
  }

  async function handleRevoke() {
    if (!revokeTarget) return
    setRevoking(true)
    setToast(null)
    try {
      await revokeConnectorToken(revokeTarget._id)
      setTokens((prev) => prev.filter((t) => t._id !== revokeTarget._id))
      setRevokeTarget(null)
    } catch (err) {
      setToast(errorMessage(err, "Could not revoke the connector token."))
    } finally {
      setRevoking(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Toast message={toast} onDismiss={dismissToast} />

      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <KeyRoundIcon className="size-5 text-primary" />
            <span className="font-semibold tracking-tight">Connect Claude</span>
          </div>
          <div className="hidden sm:block">
            <AppNavLinks />
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/">
              <ArrowLeftIcon />
              Dashboard
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Connect Claude
            </h1>
            <p className="text-sm text-muted-foreground">
              Claude can only create and edit drafts. You review and publish.
            </p>
          </div>
          <Badge variant={verified ? "default" : "outline"}>
            {verified === null
              ? "Checking email…"
              : verified
              ? "Email verified"
              : "Email not verified"}
          </Badge>
        </div>

        {verified === false && (
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <p className="font-medium">Verify your email first</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Connector tokens can only be created from a verified account. Verify
              your email in the dashboard, then come back here.
            </p>
            <Button size="sm" className="mt-3" asChild>
              <Link href="/">Go to dashboard</Link>
            </Button>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Generate a connector URL</CardTitle>
            <CardDescription>
              Give it a name to recognise it later, then paste the one-time URL
              into Claude.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault()
                handleGenerate()
              }}
            >
              <div className="flex-1 space-y-2">
                <Label htmlFor="token-name">Name (optional)</Label>
                <Input
                  id="token-name"
                  placeholder="e.g. Claude on my laptop"
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={generating || verified === false}>
                {generating && <Loader2Icon className="animate-spin" />}
                Generate connector URL
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active connectors</CardTitle>
            <CardDescription>
              Revoke a URL if you lose the device or no longer use it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : tokens.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No connector URLs yet. Generate one above to get started.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr>
                      <th className="pb-2 font-medium">Name</th>
                      <th className="pb-2 font-medium">Token</th>
                      <th className="pb-2 font-medium">Created</th>
                      <th className="pb-2 font-medium">Last used</th>
                      <th className="pb-2 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tokens.map((token) => (
                      <tr key={token._id} className="border-t border-border">
                        <td className="py-3 font-medium">{token.name}</td>
                        <td className="py-3 font-mono text-xs">•••• {token.last4}</td>
                        <td className="py-3 text-muted-foreground">
                          {formatDate(token.createdAt)}
                        </td>
                        <td className="py-3 text-muted-foreground">
                          {formatDate(token.lastUsedAt)}
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setRevokeTarget(token)}
                          >
                            <Trash2Icon />
                            <span className="hidden sm:inline">Revoke</span>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Set up Claude</CardTitle>
              <CardDescription>
                Custom connectors may require a paid Claude plan.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                {STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Try asking Claude</CardTitle>
              <CardDescription>Copy a prompt and paste it into a chat.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {PROMPTS.map((prompt, index) => (
                <div
                  key={prompt}
                  className="flex items-start gap-2 rounded-lg border border-border p-3"
                >
                  <p className="flex-1 text-sm">{prompt}</p>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0"
                    aria-label="Copy prompt"
                    onClick={() =>
                      copyText(prompt, () => {
                        setCopiedPrompt(index)
                        setTimeout(() => setCopiedPrompt(null), 2000)
                      })
                    }
                  >
                    {copiedPrompt === index ? <CheckIcon /> : <CopyIcon />}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>

      <Dialog open={!!newToken} onOpenChange={closeTokenModal}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Save your connector URL</DialogTitle>
            <DialogDescription>
              Paste this URL into Claude&apos;s custom connector settings.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-border bg-muted p-3">
            <code className="block break-all text-sm">{newToken?.mcpUrl}</code>
          </div>

          <p className="text-sm font-medium text-destructive">
            Copy this now. It won&apos;t be shown again. Anyone with this URL can
            create drafts and read responses for your account.
          </p>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                newToken &&
                copyText(newToken.mcpUrl, () => {
                  setCopiedUrl(true)
                  setTimeout(() => setCopiedUrl(false), 2000)
                })
              }
            >
              {copiedUrl ? <CheckIcon /> : <CopyIcon />}
              {copiedUrl ? "Copied" : "Copy URL"}
            </Button>
            <Button onClick={() => closeTokenModal(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!revokeTarget}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke connector?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{revokeTarget?.name}&quot; will stop working immediately.
              Claude will no longer be able to create drafts or read responses
              with this URL.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revoking}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={revoking}
              onClick={(e) => {
                e.preventDefault()
                handleRevoke()
              }}
            >
              {revoking && <Loader2Icon className="animate-spin" />}
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

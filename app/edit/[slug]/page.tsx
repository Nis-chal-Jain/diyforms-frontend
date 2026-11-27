"use client"

import Link from "next/link"
import { useRouter, useParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import {
  BotIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  ExternalLinkIcon,
  Loader2Icon,
  OctagonPauseIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
  X,
} from "lucide-react"

import { useAuth } from "@/contexts/auth-provider"
import {
  ApiRequestError,
  fetchFormBySlug,
  resumeFormResponses,
  stopFormResponses,
  updateForm,
} from "@/lib/api"
import type {
  FormDetail,
  FormQuestion,
  FormSettings,
  QuestionType,
  QuestionValidation,
} from "@/types/form"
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
import { Badge } from "@/components/ui/badge"
import { Toast } from "@/components/ui/toast"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type FormQuestionInput = Omit<FormQuestion, "_id">

type PageState = "loading" | "editing" | "submitting" | "success"

const QUESTION_TYPES: QuestionType[] = [
  "text",
  "textarea",
  "number",
  "radio",
  "checkbox",
  "select",
]

function getQuestionTypeLabel(type: QuestionType): string {
  const labels: Record<QuestionType, string> = {
    text: "Short text",
    textarea: "Long text",
    number: "Number",
    radio: "Multiple choice",
    checkbox: "Checkboxes",
    select: "Dropdown",
  }
  return labels[type]
}

export default function EditFormPage() {
  const { user } = useAuth()
  const params = useParams()
  const router = useRouter()
  const slug = (params?.slug as string) || null

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [questions, setQuestions] = useState<FormQuestionInput[]>([])
  const [settings, setSettings] = useState<Partial<FormSettings>>({})
  const [form, setForm] = useState<FormDetail | null>(null)
  const [restrictedEmails, setRestrictedEmails] = useState<string[]>([])
  const [newEmail, setNewEmail] = useState("")

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [state, setState] = useState<PageState>("loading")
  const [createdFormSlug, setCreatedFormSlug] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [action, setAction] = useState<"publish" | "stop" | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [resultDialog, setResultDialog] = useState<"published" | "stopped" | null>(
    null
  )

  const dismissToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    if (!slug) return
    let mounted = true
    ;(async () => {
      try {
        const detail: FormDetail = await fetchFormBySlug(slug)
        if (!mounted) return
        setForm(detail)
        setTitle(detail.title)
        setDescription(detail.description || "")
        setSettings(detail.settings || { status: "draft", restricted: false })
        setQuestions(
          [...detail.questions]
            .sort((a, b) => a.order - b.order)
            .map((q, index) => ({
              order: index + 1,
              type: q.type,
              label: q.label,
              description: q.description,
              placeholder: q.placeholder,
              required: q.required,
              options: q.options,
              validation: q.validation,
            }))
        )
        // Note: allowed users list isn't returned by fetchFormBySlug in current client API,
        // so we leave restrictedEmails empty for manual editing.
        setState("editing")
      } catch (err) {
        if (!mounted) return
        setState("editing")
        setToast(
          err instanceof ApiRequestError ? err.message : "Failed to load form"
        )
      }
    })()
    return () => {
      mounted = false
    }
  }, [slug])

  const busy = state !== "editing"
  const questionsLocked = (form?.totalResponses ?? 0) > 0
  const questionsDisabled = busy || questionsLocked
  const status = settings.status ?? form?.settings.status ?? "draft"
  const publicUrl =
    typeof window === "undefined"
      ? `/f/${slug ?? ""}`
      : `${window.location.origin}/f/${slug ?? ""}`

  if (!user) return null

  const addQuestion = () => {
    const newOrder = questions.length > 0 ? Math.max(...questions.map((q) => q.order)) + 1 : 1
    setQuestions([
      ...questions,
      {
        order: newOrder,
        type: "text",
        label: "",
        required: false,
      },
    ])
  }

  const updateQuestion = (order: number, updates: Partial<FormQuestionInput>) => {
    setQuestions(
      questions.map((q) => (q.order === order ? { ...q, ...updates } : q))
    )
  }

  const removeQuestion = (order: number) => {
    setQuestions(
      questions
        .filter((q) => q.order !== order)
        .map((q, index) => ({ ...q, order: index + 1 }))
    )
  }

  const moveQuestion = (order: number, direction: "up" | "down") => {
    const index = questions.findIndex((q) => q.order === order)
    if (
      (direction === "up" && index === 0) ||
      (direction === "down" && index === questions.length - 1)
    ) {
      return
    }

    const newQuestions = [...questions]
    if (direction === "up") {
      ;[newQuestions[index], newQuestions[index - 1]] = [
        newQuestions[index - 1],
        newQuestions[index],
      ]
    } else {
      ;[newQuestions[index], newQuestions[index + 1]] = [
        newQuestions[index + 1],
        newQuestions[index],
      ]
    }

    newQuestions.forEach((q, i) => {
      q.order = i + 1
    })
    setQuestions(newQuestions)
  }

  const addOption = (questionOrder: number) => {
    updateQuestion(questionOrder, {
      options: [
        ...(questions.find((q) => q.order === questionOrder)?.options || []),
        { label: "", value: `option-${Date.now()}` },
      ],
    })
  }

  const removeOption = (questionOrder: number, optionIndex: number) => {
    const question = questions.find((q) => q.order === questionOrder)
    if (!question?.options) return

    updateQuestion(questionOrder, {
      options: question.options.filter((_, i) => i !== optionIndex),
    })
  }

  const updateOption = (
    questionOrder: number,
    optionIndex: number,
    updates: { label?: string; value?: string }
  ) => {
    const question = questions.find((q) => q.order === questionOrder)
    if (!question?.options) return

    updateQuestion(questionOrder, {
      options: question.options.map((opt, i) =>
        i === optionIndex ? { ...opt, ...updates } : opt
      ),
    })
  }

  const updateValidation = (
    order: number,
    field: keyof QuestionValidation,
    raw: string
  ) => {
    const question = questions.find((q) => q.order === order)
    if (!question) return
    updateQuestion(order, {
      validation: {
        ...question.validation,
        [field]: raw === "" ? undefined : Number(raw),
      },
    })
  }

  const addRestrictedEmail = () => {
    if (!newEmail.trim()) return
    if (restrictedEmails.includes(newEmail)) return

    setRestrictedEmails([...restrictedEmails, newEmail])
    setNewEmail("")
  }

  const removeRestrictedEmail = (email: string) => {
    setRestrictedEmails(restrictedEmails.filter((e) => e !== email))
  }

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!title.trim()) {
      newErrors.title = "Title is required"
    }

    if (questions.length === 0) {
      newErrors.questions = "At least one question is required"
    }

    for (const question of questions) {
      if (!question.label.trim()) {
        newErrors[`question-${question.order}`] = "Question label is required"
      }

      if (["radio", "checkbox", "select"].includes(question.type)) {
        if (!question.options || question.options.length === 0) {
          newErrors[`options-${question.order}`] =
            `Options are required for ${getQuestionTypeLabel(question.type)}`
        }

        const seenValues = new Set<string>()
        for (const opt of question.options || []) {
          if (!opt.label.trim() || !opt.value.trim()) {
            newErrors[`option-label-${question.order}`] =
              "Each option needs a label and a value"
          }
          if (seenValues.has(opt.value)) {
            newErrors[`option-label-${question.order}`] =
              "Option values must be unique"
          }
          seenValues.add(opt.value)
        }
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!slug) return
    if (!validateForm()) return

    setState("submitting")
    setToast(null)
    try {
      const payload: Parameters<typeof updateForm>[1] = {
        title: title.trim(),
        description: description.trim() || undefined,
        settings,
        userarr: restrictedEmails,
      }

      if (!questionsLocked) {
        payload.questions = questions.map(
          ({ order, type, label, description, placeholder, required, options, validation }) => ({
            order,
            type,
            label: label.trim(),
            description: description?.trim(),
            placeholder: placeholder?.trim(),
            required,
            options,
            validation,
          })
        )
      }

      const updated = await updateForm(slug, payload)
      setCreatedFormSlug(updated.formSlug)
      setState("success")
    } catch (err) {
      setState("editing")
      setToast(
        err instanceof ApiRequestError ? err.message : "Failed to update form"
      )
    }
  }

  async function copyFormLink() {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setToast("Could not copy the link. Please copy it manually.")
    }
  }

  async function executeAction() {
    if (!slug || !action) return
    setActionLoading(true)
    setToast(null)
    try {
      if (action === "publish") {
        await resumeFormResponses(slug)
        setSettings((prev) => ({ ...prev, status: "published" }))
        setForm((prev) =>
          prev
            ? { ...prev, settings: { ...prev.settings, status: "published" } }
            : prev
        )
        setResultDialog("published")
      } else {
        await stopFormResponses(slug)
        setSettings((prev) => ({ ...prev, status: "archived" }))
        setForm((prev) =>
          prev
            ? { ...prev, settings: { ...prev.settings, status: "archived" } }
            : prev
        )
        setResultDialog("stopped")
      }
    } catch (err) {
      setToast(
        err instanceof ApiRequestError
          ? err.message
          : `Failed to ${action} form.`
      )
    } finally {
      setActionLoading(false)
      setAction(null)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Toast message={toast} onDismiss={dismissToast} />

      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold">Review &amp; edit form</h1>
            <Badge variant="outline" className="capitalize">
              {status}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/connect-claude">
                <BotIcon />
                <span className="hidden sm:inline">Connect Claude</span>
              </Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push("/")}
              disabled={state === "submitting"}
            >
              Cancel
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {form && (
          <div className="space-y-3">
            {form.source === "claude" && status === "draft" && (
              <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
                <BotIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                <p>
                  This draft was created by Claude. Review it, then publish.
                </p>
              </div>
            )}
            {questionsLocked && (
              <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                This form has {form.totalResponses} response
                {form.totalResponses === 1 ? "" : "s"}, so its questions can&apos;t
                be changed. You can still edit the title and settings.
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {(status === "draft" || status === "archived") && (
                <Button
                  onClick={() => setAction("publish")}
                  disabled={busy || actionLoading}
                >
                  <PlayIcon />
                  {status === "draft" ? "Publish" : "Resume"}
                </Button>
              )}
              {status === "published" && (
                <Button
                  variant="outline"
                  onClick={() => setAction("stop")}
                  disabled={busy || actionLoading}
                >
                  <OctagonPauseIcon />
                  Stop collecting
                </Button>
              )}
              <Button variant="outline" size="sm" asChild>
                <Link href={`/responses?slug=${form.formSlug}`}>
                  View responses
                </Link>
              </Button>
            </div>
          </div>
        )}

        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle>Form Details</CardTitle>
            <CardDescription>Update your form title and description</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="form-title">Form Title *</Label>
              <Input
                id="form-title"
                placeholder="e.g., Customer Feedback Survey"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={busy}
              />
              {errors.title && (
                <p className="mt-1 text-sm text-red-600">{errors.title}</p>
              )}
            </div>

            <div>
              <Label htmlFor="form-description">Description</Label>
              <Input
                id="form-description"
                placeholder="Optional description for your form"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={busy}
              />
            </div>
          </CardContent>
        </Card>

        {/* Settings */}
        <Card>
          <CardHeader>
            <CardTitle>Settings</CardTitle>
            <CardDescription>Configure form visibility and access</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Status</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={settings.status === "draft" ? "secondary" : "outline"}
                    className="text-left p-4"
                    onClick={() =>
                      setSettings({ ...settings, status: "draft" })
                    }
                    disabled={busy}
                  >
                    <span className="font-semibold">Draft</span>
                  </Button>
                  <Button
                    type="button"
                    variant={settings.status === "published" ? "secondary" : "outline"}
                    className="text-left p-4"
                    onClick={() =>
                      setSettings({ ...settings, status: "published" })
                    }
                    disabled={busy}
                  >
                    <span className="font-semibold">Published</span>
                  </Button>
                </div>
              </div>

              <div className="flex items-end">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!!settings.restricted}
                    onChange={(e) =>
                      setSettings({ ...settings, restricted: e.target.checked })
                    }
                    disabled={busy}
                    className="rounded border border-input"
                  />
                  <span className="text-lg font-medium pb-1">Restrict access</span>
                </label>
              </div>
            </div>

            {settings.restricted && (
              <div>
                <Label htmlFor="add-email">Allowed user emails</Label>
                <div className="mt-2 space-y-3">
                  <div className="flex gap-2">
                    <Input
                      id="add-email"
                      placeholder="user@example.com"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          addRestrictedEmail()
                        }
                      }}
                      disabled={busy}
                    />
                    <Button
                      onClick={addRestrictedEmail}
                      disabled={busy || !newEmail.trim()}
                      variant="outline"
                    >
                      Add
                    </Button>
                  </div>

                  {restrictedEmails.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {restrictedEmails.map((email) => (
                        <div
                          key={email}
                          className="flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground"
                        >
                          {email}
                          <button
                            onClick={() => removeRestrictedEmail(email)}
                            disabled={busy}
                            className="hover:opacity-70"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {errors.restricted && (
                    <p className="mt-1 text-sm text-red-600">{errors.restricted}</p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Questions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Questions</CardTitle>
              <CardDescription>Add and customize your form questions</CardDescription>
            </div>
            <Button
              onClick={addQuestion}
              disabled={questionsDisabled}
              size="sm"
            >
              <PlusIcon className="mr-2 size-4" />
              Add question
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            {errors.questions && (
              <p className="text-sm text-red-600">{errors.questions}</p>
            )}

            {questions.map((question) => (
              <div
                key={question.order}
                className="space-y-4 rounded-lg border border-border p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 space-y-2">
                    <Label>Question type</Label>
                    <Select
                      value={question.type}
                      onValueChange={(value) =>
                        updateQuestion(question.order, {
                          type: value as QuestionType,
                          options: ["radio", "checkbox", "select"].includes(value)
                            ? [{ label: "", value: "option-1" }]
                            : undefined,
                        })
                      }
                      disabled={questionsDisabled}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {QUESTION_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {getQuestionTypeLabel(type)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-end gap-1">
                    <Button
                      onClick={() => moveQuestion(question.order, "up")}
                      disabled={
                        questionsDisabled || questions[0].order === question.order
                      }
                      variant="outline"
                      size="sm"
                    >
                      <ChevronUpIcon className="size-4" />
                    </Button>
                    <Button
                      onClick={() => moveQuestion(question.order, "down")}
                      disabled={
                        questionsDisabled ||
                        questions[questions.length - 1].order === question.order
                      }
                      variant="outline"
                      size="sm"
                    >
                      <ChevronDownIcon className="size-4" />
                    </Button>
                    <Button
                      onClick={() => removeQuestion(question.order)}
                      disabled={questionsDisabled || questions.length === 1}
                      variant="destructive"
                      size="sm"
                    >
                      <TrashIcon className="size-4" />
                    </Button>
                  </div>
                </div>

                <div>
                  <Label htmlFor={`question-label-${question.order}`}>
                    Question *
                  </Label>
                  <Input
                    id={`question-label-${question.order}`}
                    placeholder="Your question here"
                    value={question.label}
                    onChange={(e) =>
                      updateQuestion(question.order, { label: e.target.value })
                    }
                    disabled={questionsDisabled}
                  />
                  {errors[`question-${question.order}`] && (
                    <p className="mt-1 text-sm text-red-600">
                      {errors[`question-${question.order}`]}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor={`question-desc-${question.order}`}>
                    Description (optional)
                  </Label>
                  <Input
                    id={`question-desc-${question.order}`}
                    placeholder="Help text for this question"
                    value={question.description || ""}
                    onChange={(e) =>
                      updateQuestion(question.order, { description: e.target.value })
                    }
                    disabled={questionsDisabled}
                  />
                </div>

                {["text", "textarea"].includes(question.type) && (
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor={`question-placeholder-${question.order}`}>
                        Placeholder (optional)
                      </Label>
                      <Input
                        id={`question-placeholder-${question.order}`}
                        placeholder="Placeholder text"
                        value={question.placeholder || ""}
                        onChange={(e) =>
                          updateQuestion(question.order, { placeholder: e.target.value })
                        }
                        disabled={questionsDisabled}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor={`min-length-${question.order}`}>
                          Minimum length
                        </Label>
                        <Input
                          id={`min-length-${question.order}`}
                          type="number"
                          min={0}
                          placeholder="No minimum"
                          value={question.validation?.minLength ?? ""}
                          onChange={(e) =>
                            updateValidation(question.order, "minLength", e.target.value)
                          }
                          disabled={questionsDisabled}
                        />
                      </div>
                      <div>
                        <Label htmlFor={`max-length-${question.order}`}>
                          Maximum length
                        </Label>
                        <Input
                          id={`max-length-${question.order}`}
                          type="number"
                          min={0}
                          placeholder="No maximum"
                          value={question.validation?.maxLength ?? ""}
                          onChange={(e) =>
                            updateValidation(question.order, "maxLength", e.target.value)
                          }
                          disabled={questionsDisabled}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {question.type === "number" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor={`min-value-${question.order}`}>Minimum value</Label>
                      <Input
                        id={`min-value-${question.order}`}
                        type="number"
                        placeholder="No minimum"
                        value={question.validation?.min ?? ""}
                        onChange={(e) =>
                          updateValidation(question.order, "min", e.target.value)
                        }
                        disabled={questionsDisabled}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`max-value-${question.order}`}>Maximum value</Label>
                      <Input
                        id={`max-value-${question.order}`}
                        type="number"
                        placeholder="No maximum"
                        value={question.validation?.max ?? ""}
                        onChange={(e) =>
                          updateValidation(question.order, "max", e.target.value)
                        }
                        disabled={questionsDisabled}
                      />
                    </div>
                  </div>
                )}

                {["radio", "checkbox", "select"].includes(question.type) && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Options</Label>
                      <Button
                        onClick={() => addOption(question.order)}
                        disabled={questionsDisabled}
                        size="sm"
                        variant="outline"
                      >
                        <PlusIcon className="mr-1 size-3" />
                        Add option
                      </Button>
                    </div>

                    {errors[`options-${question.order}`] && (
                      <p className="text-sm text-red-600">
                        {errors[`options-${question.order}`]}
                      </p>
                    )}

                    {errors[`option-label-${question.order}`] && (
                      <p className="text-sm text-red-600">
                        {errors[`option-label-${question.order}`]}
                      </p>
                    )}

                    <div className="space-y-2">
                      {question.options?.map((option, idx) => (
                        <div
                          key={`${question.order}-${idx}`}
                          className="grid grid-cols-[1fr_1fr_auto] gap-2"
                        >
                          <Input
                            placeholder={`Option ${idx + 1} label`}
                            value={option.label}
                            onChange={(e) =>
                              updateOption(question.order, idx, {
                                label: e.target.value,
                              })
                            }
                            disabled={questionsDisabled}
                          />
                          <Input
                            placeholder="Value"
                            value={option.value}
                            onChange={(e) =>
                              updateOption(question.order, idx, {
                                value: e.target.value,
                              })
                            }
                            disabled={questionsDisabled}
                          />
                          <Button
                            onClick={() =>
                              removeOption(question.order, idx)
                            }
                            disabled={
                              questionsDisabled ||
                              (question.options?.length || 0) <= 1
                            }
                            variant="destructive"
                            size="sm"
                          >
                            <X className="size-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={question.required}
                    onChange={(e) =>
                      updateQuestion(question.order, { required: e.target.checked })
                    }
                    disabled={questionsDisabled}
                    className="rounded border border-input"
                  />
                  <span className="text-sm font-medium">Required question</span>
                </label>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2 pb-8">
          <Button
            variant="outline"
            onClick={() => router.push("/")}
            disabled={state === "submitting"}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={state !== "editing"}
          >
            {state === "submitting" && (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            )}
            {state === "success" ? "Updated" : "Save changes"}
          </Button>
        </div>

        <Dialog
          open={state === "success"}
          onOpenChange={(open) => {
            if (!open) setState("editing")
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Form updated</DialogTitle>
              <DialogDescription>
                Your changes were saved. Share the public link below if needed.
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted p-3">
              <code className="flex-1 break-all text-sm text-muted-foreground">
                {publicUrl}
              </code>
              <Button
                size="sm"
                variant="ghost"
                onClick={copyFormLink}
                className="shrink-0"
              >
                {copied ? <CheckIcon /> : <CopyIcon />}
              </Button>
            </div>

            <DialogFooter>
              <Button variant="outline" asChild>
                <a href={`/f/${createdFormSlug ?? slug}`} target="_blank" rel="noopener noreferrer">
                  <ExternalLinkIcon />
                  Open form
                </a>
              </Button>
              <Button onClick={() => setState("editing")}>Done</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={!!action}
          onOpenChange={(open) => {
            if (!open) setAction(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {action === "publish" ? "Publish this form?" : "Stop collecting?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {action === "publish"
                  ? "Publishing makes the form public and starts accepting responses."
                  : "The form will be archived and will no longer accept responses."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={actionLoading}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={actionLoading}
                onClick={(e) => {
                  e.preventDefault()
                  executeAction()
                }}
              >
                {actionLoading && <Loader2Icon className="animate-spin" />}
                {action === "publish" ? "Publish" : "Stop collecting"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog
          open={!!resultDialog}
          onOpenChange={(open) => {
            if (!open) setResultDialog(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {resultDialog === "published" ? "Form is live" : "Responses stopped"}
              </DialogTitle>
              <DialogDescription>
                {resultDialog === "published"
                  ? "Your form is published and ready to share."
                  : "The form is archived and no longer accepting responses."}
              </DialogDescription>
            </DialogHeader>

            {resultDialog === "published" && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted p-3">
                <code className="flex-1 break-all text-sm">{publicUrl}</code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={copyFormLink}
                  className="shrink-0"
                >
                  {copied ? <CheckIcon /> : <CopyIcon />}
                </Button>
              </div>
            )}

            <DialogFooter>
              {resultDialog === "published" && (
                <Button variant="outline" asChild>
                  <a href={`/f/${slug}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLinkIcon />
                    Open
                  </a>
                </Button>
              )}
              <Button onClick={() => setResultDialog(null)}>Done</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}

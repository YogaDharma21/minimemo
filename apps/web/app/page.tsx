"use client"

import { LandingPage } from "@/components/landing-page"
import { MissingVariablesView, hasClientConfig } from "@/components/providers"
import {
  ZenDatePanel,
  ZenTimePanel,
  formatPickerDate,
} from "@/components/zen-pickers"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useAction, useMutation, useQuery } from "convex/react"
import { api } from "@workspace/convex/api"
import { useAuth, useClerk, useUser } from "@clerk/nextjs"
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ImagePlus,
  Lock,
  Plus,
  Search,
  Star,
  X,
} from "lucide-react"
import { Markdown, toggleTaskInMarkdown } from "@workspace/ui/components/markdown"
import { isSafeUrl } from "@workspace/ui/lib/markdown"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Sheet, SheetContent, SheetTitle } from "@workspace/ui/components/sheet"
import { hashPin } from "@/lib/pin"
import { compressImage } from "@/lib/image"

type View = "day" | "month" | "year" | "important"
type TabMode = "all" | "notes" | "tasks"
type ComposerKind = "note" | "task"
type PinMode = "set" | "check" | "reset" | "manage"

type Note = {
  _id: string
  body: string
  photoIds: string[]
  photoUrls: string[]
  important: boolean
  createdAt: number
  ownerId: string
  isLocked?: boolean
}

type Task = {
  _id: string
  ownerId: string
  title: string
  detail?: string
  time?: string
  date: string
  done: boolean
  createdAt: number
  updatedAt?: number
}

type DraftPhoto =
  | { kind: "stored"; storageId: string; url: string }
  | { kind: "new"; file: File; url: string }

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

const DOW_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

const DOW_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

const fmtTime24 = (timestamp: number) => {
  const d = new Date(timestamp)
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

const fmtHour24 = (h: number) => `${String(h).padStart(2, "0")}:00`

const fmtDateAndTime = (timestamp: number) => {
  const d = new Date(timestamp)
  return `${MONTHS[d.getMonth()] ?? ""} ${d.getDate()}, ${fmtTime24(timestamp)}`
}

const toLocalDateStr = (d: Date) => {
  const y = String(d.getFullYear()).padStart(4, "0")
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

const parseLocalDate = (dateStr: string) => {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

const nextCalendarDay = (dateStr: string): string => {
  const [yStr, mStr, dStr] = dateStr.split("-")
  const dt = new Date(
    Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + 1)
  )
  const y = String(dt.getUTCFullYear()).padStart(4, "0")
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0")
  const day = String(dt.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

const formatShortDate = (dateStr: string) => {
  const [, mStr, dStr] = dateStr.split("-")
  const m = Number(mStr) - 1
  const d = Number(dStr)
  return `${MONTHS[m] ?? ""} ${d}`
}

const startOfDay = (d: Date) => {
  const c = new Date(d)
  c.setHours(0, 0, 0, 0)
  return c
}

const hasClerkSession = () => {
  if (typeof document === "undefined") return false
  return (
    /(?:^|;\s*)(?:__session|__client_uat|__clerk_db_jwt)\s*=\s*([^;]+)/.test(
      document.cookie
    ) && !/(?:^|;\s*)__client_uat\s*=\s*0(?:;|$)/.test(document.cookie)
  )
}

const getInitials = (
  firstName?: string | null,
  lastName?: string | null,
  fullName?: string | null,
  email?: string | null
): string => {
  const a = firstName?.trim()
  const b = lastName?.trim()
  if (a && b) return `${a[0]}${b[0]}`.toUpperCase()
  const name = fullName?.trim()
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase()
    }
    return name.slice(0, 2).toUpperCase()
  }
  const mail = email?.trim()
  if (mail) return mail.slice(0, 1).toUpperCase()
  return "M"
}

const highlightMatch = (text: string, query: string): ReactNode => {
  const q = query.trim()
  if (!q || !text) return text
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx === -1) return text

  const start = idx > 60 ? Math.max(0, idx - 30) : 0
  const end = Math.min(text.length, Math.max(start + 140, idx + q.length + 30))
  const snippet =
    (start > 0 ? "... " : "") +
    text.slice(start, end) +
    (end < text.length ? "..." : "")

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const parts = snippet.split(new RegExp(`(${escaped})`, "gi")).filter(Boolean)

  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={i}
        className="rounded-[2px] bg-signal-soft px-0.5 text-signal"
      >
        {part}
      </mark>
    ) : (
      part
    )
  )
}

export default function Page() {
  if (!hasClientConfig) {
    return <MissingVariablesView />
  }
  return <MemoWorkspace />
}

function MemoWorkspace() {
  const { isLoaded, isSignedIn, userId } = useAuth()
  const { user } = useUser()
  const { signOut } = useClerk()
  const [activePinHash, setActivePinHash] = useState<string | null>(null)
  const unlocked = Boolean(activePinHash)

  useEffect(() => {
    setActivePinHash(null)
  }, [userId])

  const notes = useQuery(
    api.notes.listMine,
    activePinHash ? { pinHash: activePinHash } : {}
  ) as Note[] | undefined
  const tasks = useQuery(api.tasks.listMine, {}) as Task[] | undefined
  const settings = useQuery(api.userSettings.getMe, {}) as
    | { hasPin: boolean }
    | null
    | undefined

  const createNote = useMutation(api.notes.create)
  const updateNote = useMutation(api.notes.update)
  const createTask = useMutation(api.tasks.create)
  const updateTask = useMutation(api.tasks.update)
  const toggleTaskDone = useMutation(api.tasks.toggleDone).withOptimisticUpdate(
    (localStore, { id }) => {
      const current = localStore.getQuery(api.tasks.listMine, {})
      if (Array.isArray(current)) {
        localStore.setQuery(
          api.tasks.listMine,
          {},
          current.map((t) =>
            t._id === id ? { ...t, done: !t.done, updatedAt: Date.now() } : t
          )
        )
      }
    }
  )
  const rolloverTaskTomorrow = useMutation(
    api.tasks.rolloverTomorrow
  ).withOptimisticUpdate((localStore, { id, todayDate }) => {
    const current = localStore.getQuery(api.tasks.listMine, {})
    if (Array.isArray(current)) {
      localStore.setQuery(
        api.tasks.listMine,
        {},
        current.map((t) => {
          if (t._id !== id) return t
          const baseDate = todayDate && t.date < todayDate ? todayDate : t.date
          return {
            ...t,
            date: nextCalendarDay(baseDate),
            updatedAt: Date.now(),
          }
        })
      )
    }
  })
  const removeTask = useMutation(api.tasks.remove).withOptimisticUpdate(
    (localStore, { id }) => {
      const current = localStore.getQuery(api.tasks.listMine, {})
      if (Array.isArray(current)) {
        localStore.setQuery(
          api.tasks.listMine,
          {},
          current.filter((t) => t._id !== id)
        )
      }
    }
  )
  const removeNote = useMutation(api.notes.remove).withOptimisticUpdate(
    (localStore, { id, pinHash }) => {
      const queryArgsList: Array<{ pinHash?: string }> = [{}]
      if (activePinHash) queryArgsList.push({ pinHash: activePinHash })
      if (pinHash && pinHash !== activePinHash) queryArgsList.push({ pinHash })
      for (const qArgs of queryArgsList) {
        const current = localStore.getQuery(api.notes.listMine, qArgs)
        if (Array.isArray(current)) {
          localStore.setQuery(
            api.notes.listMine,
            qArgs,
            current.filter((n) => n._id !== id)
          )
        }
      }
    }
  )
  const setImportant = useMutation(api.notes.setImportant).withOptimisticUpdate(
    (localStore, { id, important, pinHash }) => {
      const queryArgsList: Array<{ pinHash?: string }> = [{}]
      if (activePinHash) queryArgsList.push({ pinHash: activePinHash })
      if (pinHash && pinHash !== activePinHash) queryArgsList.push({ pinHash })
      for (const qArgs of queryArgsList) {
        const current = localStore.getQuery(api.notes.listMine, qArgs)
        if (Array.isArray(current)) {
          localStore.setQuery(
            api.notes.listMine,
            qArgs,
            current.map((n) =>
              n._id === id
                ? {
                    ...n,
                    important,
                    isLocked: important
                      ? Boolean(n.isLocked && !unlocked)
                      : false,
                  }
                : n
            )
          )
        }
      }
    }
  )
  const getUploadUrl = useMutation(api.notes.generateUploadUrl)
  const setPinHash = useMutation(api.userSettings.setPinHash)
  const removePin = useMutation(api.userSettings.removePin)
  const verifyPin = useMutation(api.userSettings.verifyPin)
  const exportArchive = useAction(api.export.exportArchive)

  const [exporting, setExporting] = useState(false)
  const activePinHashRef = useRef<string | null>(null)
  useEffect(() => {
    activePinHashRef.current = activePinHash
  }, [activePinHash])

  const [view, setView] = useState<View>("day")
  const [tabMode, setTabMode] = useState<TabMode>("all")
  const [cursor, setCursor] = useState<Date>(() => new Date())
  const [showAllHours, setShowAllHours] = useState(false)
  const [monthActiveOnly, setMonthActiveOnly] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToastMsg(msg)
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null)
    }, 2400)
  }, [])
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const [sheetOpen, setSheetOpen] = useState(false)
  const [composerKind, setComposerKind] = useState<ComposerKind>("note")
  const [editId, setEditId] = useState<string | null>(null)
  const [editTaskId, setEditTaskId] = useState<string | null>(null)
  const [editTaskDone, setEditTaskDone] = useState(false)
  const [editTaskDate, setEditTaskDate] = useState("")
  const [editOriginalImportant, setEditOriginalImportant] = useState(false)
  const [draftImportant, setDraftImportant] = useState(false)
  const [draftBody, setDraftBody] = useState("")
  const [draftPhotos, setDraftPhotos] = useState<DraftPhoto[]>([])
  const [taskTitle, setTaskTitle] = useState("")
  const [taskDetail, setTaskDetail] = useState("")
  const [taskDate, setTaskDate] = useState("")
  const [taskTime, setTaskTime] = useState("")
  const [openPicker, setOpenPicker] = useState<"date" | "time" | null>(null)
  const [composerError, setComposerError] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const [pinOpen, setPinOpen] = useState(false)
  const [pinMode, setPinMode] = useState<PinMode>("check")
  const [pinValue, setPinValue] = useState("")
  const [pinError, setPinError] = useState("")
  const pinResolve = useRef<((ok: boolean) => void) | null>(null)

  const [viewer, setViewer] = useState<{
    list: string[]
    index: number
  } | null>(null)

  const fileRef = useRef<HTMLInputElement>(null)
  const replaceIdx = useRef(-1)
  const blobUrlsRef = useRef<Set<string>>(new Set())
  const revokeBlobUrl = useCallback((url: string) => {
    if (blobUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url)
      blobUrlsRef.current.delete(url)
    }
  }, [])
  const revokeAllBlobs = useCallback(() => {
    blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    blobUrlsRef.current.clear()
  }, [])

  const touchX = useRef(0)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [nowTick, setNowTick] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 60000)
    return () => clearInterval(id)
  }, [])

  const all = useMemo(() => notes ?? [], [notes])
  const allTasks = useMemo(() => tasks ?? [], [tasks])

  const dayNotesRaw = useMemo(
    () =>
      all
        .filter((n) => sameDay(new Date(n.createdAt), cursor))
        .sort((a, b) => a.createdAt - b.createdAt),
    [all, cursor]
  )

  const importantNotesRaw = useMemo(
    () =>
      all.filter((n) => n.important).sort((a, b) => b.createdAt - a.createdAt),
    [all]
  )

  const activeNoteIds = useMemo(() => {
    const visibleActive =
      view === "day"
        ? dayNotesRaw
        : view === "important"
          ? importantNotesRaw
          : []
    const ids = visibleActive
      .filter(
        (n) => !n.isLocked && (!n.important || unlocked) && n.photoIds.length > 0
      )
      .map((n) => n._id)
    if (editId) {
      const editing = all.find((n) => n._id === editId)
      if (
        editing &&
        !editing.isLocked &&
        (!editing.important || unlocked) &&
        editing.photoIds.length > 0
      ) {
        ids.push(editing._id)
      }
    }
    return Array.from(new Set(ids))
  }, [view, dayNotesRaw, importantNotesRaw, editId, all, unlocked])

  const photoUrlMap = (useQuery(
    api.notes.getPhotoUrls,
    activeNoteIds.length
      ? {
          noteIds: activeNoteIds as any,
          pinHash: activePinHash ?? undefined,
        }
      : "skip"
  ) ?? {}) as Record<string, string>

  const dayNotes = useMemo(
    () =>
      dayNotesRaw.map((n) => ({
        ...n,
        photoUrls: n.photoIds
          .map((id) => photoUrlMap[id])
          .filter((u): u is string => Boolean(u)),
      })),
    [dayNotesRaw, photoUrlMap]
  )

  const importantNotes = useMemo(
    () =>
      importantNotesRaw.map((n) => ({
        ...n,
        photoUrls: n.photoIds
          .map((id) => photoUrlMap[id])
          .filter((u): u is string => Boolean(u)),
      })),
    [importantNotesRaw, photoUrlMap]
  )

  const matchingNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return all
      .filter((n) => !n.isLocked && n.body.toLowerCase().includes(q))
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [all, searchQuery])

  const matchingTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return allTasks
      .filter((t) => {
        if (t.title.toLowerCase().includes(q)) return true
        if (t.detail?.toLowerCase().includes(q)) return true
        return false
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  }, [allTasks, searchQuery])

  const shift = useCallback(
    (d: number) => {
      setCursor((c) => {
        const n = new Date(c)
        if (view === "day") n.setDate(n.getDate() + d)
        else if (view === "month") n.setMonth(n.getMonth() + d)
        else if (view === "year") n.setFullYear(n.getFullYear() + d)
        return n
      })
    },
    [view]
  )

  const drill = useCallback((v: View, date?: Date) => {
    if (date) setCursor(date)
    setView(v)
  }, [])

  const openNew = useCallback(() => {
    revokeAllBlobs()
    setEditId(null)
    setEditTaskId(null)
    setEditTaskDone(false)
    setEditTaskDate("")
    setEditOriginalImportant(false)
    setDraftImportant(false)
    setComposerKind(tabMode === "tasks" ? "task" : "note")
    setDraftBody("")
    setDraftPhotos([])
    setTaskTitle("")
    setTaskDetail("")
    setTaskDate(toLocalDateStr(cursor))
    setTaskTime("")
    setOpenPicker(null)
    setComposerError("")
    setConfirmDelete(false)
    setSheetOpen(true)
  }, [revokeAllBlobs, tabMode, cursor])

  const closePin = useCallback((ok: boolean) => {
    setPinOpen(false)
    pinResolve.current?.(ok)
    pinResolve.current = null
  }, [])

  // Close user menu on outside click.
  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    window.addEventListener("pointerdown", onPointerDown)
    return () => window.removeEventListener("pointerdown", onPointerDown)
  }, [menuOpen])

  // Auto-resize composer textarea cleanly.
  useEffect(() => {
    if (!sheetOpen) return
    const el = textareaRef.current
    if (!el) return
    el.style.height = "auto"
    const maxH = typeof window !== "undefined" ? window.innerHeight * 0.5 : 320
    el.style.height = `${Math.max(140, Math.min(el.scrollHeight, maxH))}px`
  }, [sheetOpen, composerKind, draftBody, taskTitle])

  // Priority Escape order: viewer, user popover, PIN dialog, Search, Composer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (viewer) {
          e.preventDefault()
          e.stopPropagation()
          setViewer(null)
          return
        }
        if (menuOpen) {
          e.preventDefault()
          e.stopPropagation()
          setMenuOpen(false)
          return
        }
        if (pinOpen) {
          e.preventDefault()
          e.stopPropagation()
          closePin(false)
          return
        }
        if (searchOpen) {
          e.preventDefault()
          e.stopPropagation()
          setSearchOpen(false)
          return
        }
        if (sheetOpen) {
          e.preventDefault()
          e.stopPropagation()
          setSheetOpen(false)
          return
        }
        return
      }

      if (viewer || pinOpen || sheetOpen) return

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setMenuOpen(false)
        setSearchOpen((prev) => !prev)
        return
      }

      const active = document.activeElement
      const typing =
        active &&
        (/INPUT|TEXTAREA/.test(active.tagName) ||
          (active as HTMLElement).isContentEditable)
      if (typing) return

      if (e.key === "/" && !searchOpen) {
        e.preventDefault()
        setMenuOpen(false)
        setSearchOpen(true)
        return
      }

      if (searchOpen || menuOpen) return

      if (e.key === "ArrowRight" && view !== "important") {
        shift(1)
        return
      }
      if (e.key === "ArrowLeft" && view !== "important") {
        shift(-1)
        return
      }
      if (
        e.key.toLowerCase() === "n" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.shiftKey
      ) {
        e.preventDefault()
        openNew()
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [
    viewer,
    menuOpen,
    pinOpen,
    searchOpen,
    sheetOpen,
    view,
    shift,
    openNew,
    closePin,
  ])

  useEffect(() => {
    if (searchOpen) {
      const timer = setTimeout(() => searchInputRef.current?.focus(), 40)
      return () => clearTimeout(timer)
    }
    setSearchQuery("")
  }, [searchOpen])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [view])

  const askPin = useCallback(
    (mode: PinMode): Promise<boolean> => {
      if (mode === "check" && unlocked) return Promise.resolve(true)
      setPinMode(mode)
      setPinValue("")
      setPinError("")
      setPinOpen(true)
      return new Promise((res) => {
        pinResolve.current = res
      })
    },
    [unlocked]
  )

  const verifyAndUnlock = useCallback(
    async (rawPin: string): Promise<boolean> => {
      if (!userId) return false
      const hash = await hashPin(userId, rawPin)
      const ok = await verifyPin({ pinHash: hash })
      if (ok) {
        setActivePinHash(hash)
        activePinHashRef.current = hash
        showToast("Vault unlocked")
        return true
      }
      return false
    },
    [userId, verifyPin, showToast]
  )

  const submitPin = async () => {
    if (!userId) return
    if (pinMode === "set" || pinMode === "reset" || pinMode === "manage") {
      if (pinValue.length < 4) {
        setPinError("Four characters or more.")
        return
      }
      const hash = await hashPin(userId, pinValue)
      await setPinHash({ pinHash: hash })
      setActivePinHash(hash)
      activePinHashRef.current = hash
      showToast("PIN saved")
      closePin(true)
      return
    }
    const ok = await verifyAndUnlock(pinValue)
    if (ok) {
      closePin(true)
    } else {
      setPinError("Wrong PIN.")
    }
  }

  const handleRemovePin = async () => {
    try {
      await removePin({ pinHash: activePinHash ?? undefined })
      setActivePinHash(null)
      activePinHashRef.current = null
      if (view === "important") {
        setView("day")
      }
      showToast("PIN removed")
      closePin(true)
    } catch {
      setPinError("Wrong PIN.")
    }
  }

  const needPin = useCallback(async (): Promise<boolean> => {
    if (unlocked) return true
    if (!settings?.hasPin) return askPin("set")
    return askPin("check")
  }, [unlocked, settings, askPin])

  const lockVault = useCallback(() => {
    setActivePinHash(null)
    activePinHashRef.current = null
    if (view === "important") setView("day")
    showToast("Vault locked")
  }, [view, showToast])

  const openImportant = () => {
    setMenuOpen(false)
    if (view === "important") {
      setView("day")
      return
    }
    setView("important")
  }

  const handleExport = async () => {
    if (exporting) return
    let pinHashToUse: string | undefined = activePinHashRef.current ?? undefined

    if (settings?.hasPin && !pinHashToUse) {
      setMenuOpen(false)
      const ok = await askPin("check")
      if (!ok) return
      pinHashToUse = activePinHashRef.current ?? undefined
    }

    setExporting(true)
    try {
      const res = await exportArchive(
        pinHashToUse ? { pinHash: pinHashToUse } : {}
      )
      if (res?.downloadUrl && isSafeUrl(res.downloadUrl)) {
        const a = document.createElement("a")
        a.href = res.downloadUrl
        a.download = res.filename || "minimemo-export.zip"
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        showToast("Exported archive")
      } else if (res?.downloadUrl) {
        showToast("Export failed")
      }
    } catch {
      showToast("Export failed")
    } finally {
      setExporting(false)
      setMenuOpen(false)
    }
  }

  const toggleStar = async (note: Note) => {
    if ((note.isLocked || !note.important || !unlocked) && !(await needPin())) {
      return
    }
    const nextImportant = !note.important
    await setImportant({
      id: note._id as any,
      important: nextImportant,
      pinHash: activePinHashRef.current ?? undefined,
    })
    showToast(nextImportant ? "Starred" : "Unstarred")
  }

  const openEdit = async (note: Note) => {
    if (note.isLocked || (note.important && !unlocked)) {
      const ok = await needPin()
      if (!ok) return
      const fresh = all.find((n) => n._id === note._id && !n.isLocked)
      if (fresh) note = fresh
    }
    revokeAllBlobs()
    setEditTaskId(null)
    setEditTaskDone(false)
    setEditTaskDate("")
    setComposerKind("note")
    setEditId(note._id)
    setEditOriginalImportant(note.important)
    setDraftImportant(note.important)
    setDraftBody(note.body)
    setDraftPhotos(
      note.photoIds.map((id) => ({
        kind: "stored" as const,
        storageId: id,
        url: photoUrlMap[id] ?? "",
      }))
    )
    setOpenPicker(null)
    setComposerError("")
    setConfirmDelete(false)
    setSheetOpen(true)
  }

  const openEditTask = (task: Task) => {
    revokeAllBlobs()
    setEditId(null)
    setEditOriginalImportant(false)
    setDraftImportant(false)
    setComposerKind("task")
    setEditTaskId(task._id)
    setEditTaskDone(task.done)
    setEditTaskDate(task.date)
    setTaskTitle(task.title)
    setTaskDetail(task.detail ?? "")
    setTaskDate(task.date)
    setTaskTime(task.time ?? "")
    setOpenPicker(null)
    setComposerError("")
    setConfirmDelete(false)
    setSheetOpen(true)
  }

  const toggleComposerKind = () => {
    if (editId || editTaskId) return
    setComposerError("")
    setOpenPicker(null)
    if (composerKind === "note") {
      if (!taskTitle && draftBody) setTaskTitle(draftBody)
      setComposerKind("task")
    } else {
      if (!draftBody && taskTitle) setDraftBody(taskTitle)
      setComposerKind("note")
    }
  }

  const toggleDraftStar = async () => {
    if (!draftImportant && !(await needPin())) return
    setDraftImportant((prev) => !prev)
  }

  const pickPhotos = (replace: number) => {
    replaceIdx.current = replace
    if (fileRef.current) {
      fileRef.current.multiple = replace < 0
      fileRef.current.click()
    }
  }

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const currentReplace = replaceIdx.current
    const list = Array.from(files)
    if (fileRef.current) fileRef.current.value = ""
    replaceIdx.current = -1

    const compressed = await Promise.all(list.map((file) => compressImage(file)))
    const made: DraftPhoto[] = compressed.map((file) => {
      const url = URL.createObjectURL(file)
      blobUrlsRef.current.add(url)
      return {
        kind: "new" as const,
        file,
        url,
      }
    })
    setDraftPhotos((prev) => {
      if (currentReplace >= 0 && made[0]) {
        const target = prev[currentReplace]
        if (target?.kind === "new") {
          revokeBlobUrl(target.url)
        }
        for (let i = 1; i < made.length; i++) {
          const extra = made[i]
          if (extra) revokeBlobUrl(extra.url)
        }
        const next = prev.slice()
        next[currentReplace] = made[0]
        return next
      }
      return prev.concat(made)
    })
  }

  const removeDraftPhoto = (index: number) => {
    setDraftPhotos((prev) => {
      const target = prev[index]
      if (target?.kind === "new") {
        revokeBlobUrl(target.url)
      }
      return prev.filter((_, j) => j !== index)
    })
  }

  const uploadDrafts = async (): Promise<string[]> => {
    return Promise.all(
      draftPhotos.map(async (p) => {
        if (p.kind === "stored") return p.storageId
        const url = (await getUploadUrl({})) as string
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": p.file.type || "image/jpeg" },
          body: p.file,
        })
        if (!res.ok) throw new Error("Upload failed")
        const { storageId } = (await res.json()) as { storageId: string }
        return storageId
      })
    )
  }

  const hydratedEditIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (!sheetOpen || !editId) {
      hydratedEditIdRef.current = null
      return
    }
    if (hydratedEditIdRef.current === editId) return
    const current = all.find((n) => n._id === editId)
    if (current && !current.isLocked) {
      hydratedEditIdRef.current = editId
      if (!draftBody && !draftPhotos.length) {
        setDraftBody(current.body)
        setDraftPhotos(
          current.photoIds.map((id) => ({
            kind: "stored" as const,
            storageId: id,
            url: photoUrlMap[id] ?? "",
          }))
        )
      }
    }
  }, [all, editId, sheetOpen, draftBody, draftPhotos.length, photoUrlMap])

  useEffect(() => {
    if (!sheetOpen || !editId) return
    setDraftPhotos((prev) => {
      let changed = false
      const next = prev.map((p) => {
        if (p.kind === "stored" && !p.url && photoUrlMap[p.storageId]) {
          changed = true
          return { ...p, url: photoUrlMap[p.storageId]! }
        }
        return p
      })
      return changed ? next : prev
    })
  }, [photoUrlMap, sheetOpen, editId])

  useEffect(() => {
    if (!sheetOpen) {
      revokeAllBlobs()
      setDraftPhotos((prev) => (prev.length ? [] : prev))
      setConfirmDelete(false)
      setOpenPicker(null)
      setComposerError("")
    }
  }, [sheetOpen, revokeAllBlobs])

  useEffect(() => {
    return () => {
      revokeAllBlobs()
    }
  }, [revokeAllBlobs])

  const saveNote = async () => {
    const body = draftBody.trim()
    if (!body && !draftPhotos.length) {
      setComposerError("Write a thought or add a photo.")
      return
    }
    if (saving) return
    setComposerError("")
    setSaving(true)
    try {
      const photoIds = (await uploadDrafts()) as any
      if (editId) {
        await updateNote({
          id: editId as any,
          body,
          photoIds,
          pinHash: activePinHashRef.current ?? undefined,
        })
        if (draftImportant !== editOriginalImportant) {
          await setImportant({
            id: editId as any,
            important: draftImportant,
            pinHash: activePinHashRef.current ?? undefined,
          })
        }
      } else {
        const base = sameDay(cursor, new Date())
          ? Date.now()
          : startOfDay(cursor).getTime() +
            (Date.now() - startOfDay(new Date()).getTime())
        const newId = await createNote({ body, photoIds, createdAt: base })
        if (draftImportant && newId) {
          await setImportant({
            id: newId as any,
            important: true,
            pinHash: activePinHashRef.current ?? undefined,
          })
        }
      }
      setSheetOpen(false)
      showToast("Saved")
    } catch (err: any) {
      setComposerError(err?.message || "Failed to save note.")
    } finally {
      setSaving(false)
    }
  }

  const saveTask = async () => {
    const title = taskTitle.trim()
    if (!title) {
      setComposerError("Enter a task title.")
      return
    }
    if (saving) return
    const date = taskDate.trim() || toLocalDateStr(cursor)
    const detail = taskDetail.trim() || undefined
    const time = taskTime.trim() || undefined
    setComposerError("")
    setSaving(true)
    try {
      if (editTaskId) {
        await updateTask({
          id: editTaskId as any,
          title,
          detail,
          date,
          time,
        })
      } else {
        await createTask({
          title,
          detail,
          date,
          time,
        })
      }
      setSheetOpen(false)
      showToast("Task saved")
    } catch (err: any) {
      setComposerError(err?.message || "Failed to save task.")
    } finally {
      setSaving(false)
    }
  }

  const confirmDeleteEntry = async () => {
    try {
      if (editId) {
        await removeNote({
          id: editId as any,
          pinHash: activePinHashRef.current ?? undefined,
        })
        setSheetOpen(false)
        showToast("Deleted")
      } else if (editTaskId) {
        await removeTask({ id: editTaskId as any })
        setSheetOpen(false)
        showToast("Deleted")
      }
    } catch {
      showToast("Delete failed")
    }
  }

  const handleToggleTaskDone = useCallback(
    async (task: Task) => {
      try {
        await toggleTaskDone({ id: task._id as any })
      } catch (err) {
        console.error("Failed to toggle task", err)
      }
    },
    [toggleTaskDone]
  )

  const handleRolloverTask = useCallback(
    async (task: Task) => {
      const todayStr = toLocalDateStr(new Date())
      const baseDate = task.date < todayStr ? todayStr : task.date
      const nextDate = nextCalendarDay(baseDate)
      try {
        await rolloverTaskTomorrow({
          id: task._id as any,
          todayDate: todayStr,
        })
        showToast(`Moved to ${formatShortDate(nextDate)}`)
      } catch (err) {
        console.error("Failed to roll over task", err)
      }
    },
    [rolloverTaskTomorrow, showToast]
  )

  const handleToggleTask = useCallback(
    async (note: Note, taskIndex: number) => {
      const nextBody = toggleTaskInMarkdown(note.body, taskIndex)
      if (nextBody === note.body) return
      try {
        await updateNote({
          id: note._id as any,
          body: nextBody,
          photoIds: (note.photoIds ?? []) as any,
          pinHash: activePinHashRef.current ?? undefined,
        })
      } catch (err) {
        console.error("Failed to toggle task", err)
      }
    },
    [updateNote]
  )

  if (!isLoaded) {
    if (hasClerkSession()) return <PageSkeleton />
    return <LandingPage />
  }
  if (!isSignedIn) return <LandingPage />

  const today = new Date()
  const todayStr = toLocalDateStr(today)
  const isOnToday = view === "day" && sameDay(cursor, today)
  const initials = getInitials(
    user?.firstName,
    user?.lastName,
    user?.fullName,
    user?.primaryEmailAddress?.emailAddress
  )
  const canMoveComposerTask = Boolean(
    editTaskId && !editTaskDone && editTaskDate <= todayStr
  )

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="app-bar sticky top-0 z-30 h-[48px] border-b border-border-subtle bg-bg">
        <div className="mx-auto flex h-full w-full max-w-[720px] items-center justify-between gap-2 px-[12px] sm:px-[18px]">
          <div className="flex min-w-0 items-center gap-0.5 sm:gap-1.5">
            <nav
              aria-label="Date navigation"
              className="flex items-center font-mono text-[11.5px] text-fg-muted sm:text-[12px]"
            >
              <button
                type="button"
                onClick={() => setView("year")}
                className={`inline-flex h-[44px] items-center rounded-[6px] px-1 transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:h-[28px] sm:px-1.5 ${
                  view === "year" ? "text-fg" : ""
                }`}
              >
                {cursor.getFullYear()}
              </button>
              <span className="px-0.5 opacity-35" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={() => setView("month")}
                className={`inline-flex h-[44px] items-center rounded-[6px] px-1 transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:h-[28px] sm:px-1.5 ${
                  view === "month" ? "text-fg" : ""
                }`}
              >
                {MONTHS[cursor.getMonth()]}
              </button>
              <span className="px-0.5 opacity-35" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={() => setView("day")}
                className={`inline-flex h-[44px] items-center rounded-[6px] px-1 transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:h-[28px] sm:px-1.5 ${
                  view === "day" ? "text-fg" : ""
                }`}
              >
                {cursor.getDate()}
              </button>
            </nav>

            {view !== "important" && (
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => shift(-1)}
                  aria-label="Previous"
                  className="inline-flex h-[44px] w-[32px] items-center justify-center rounded-[6px] text-fg-subtle transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:size-[28px]"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => shift(1)}
                  aria-label="Next"
                  className="inline-flex h-[44px] w-[32px] items-center justify-center rounded-[6px] text-fg-subtle transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:size-[28px]"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            )}

            {!isOnToday && view !== "important" && (
              <button
                type="button"
                onClick={() => {
                  setCursor(new Date())
                  setView("day")
                }}
                className="inline-flex h-[44px] shrink-0 items-center rounded-[6px] px-1.5 text-[12px] font-medium whitespace-nowrap text-signal transition-opacity duration-[120ms] ease-zen hover:opacity-80 sm:h-[28px]"
              >
                Today
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false)
                setSearchOpen(true)
              }}
              aria-label="Search"
              className={`inline-flex h-[44px] w-[36px] items-center justify-center rounded-[6px] transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:size-[30px] ${
                searchOpen ? "text-fg" : "text-fg-muted"
              }`}
            >
              <Search className="size-[16px]" />
            </button>

            <button
              type="button"
              onClick={openImportant}
              aria-label="Important"
              className={`inline-flex h-[44px] w-[36px] items-center justify-center rounded-[6px] transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:size-[30px] ${
                view === "important" ? "text-signal" : "text-fg-muted"
              }`}
            >
              <Star
                className="size-[16px]"
                fill={view === "important" ? "currentColor" : "none"}
              />
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-expanded={menuOpen}
                aria-controls="userPopover"
                className="inline-flex h-[44px] w-[38px] items-center justify-center rounded-full sm:h-[30px] sm:w-[30px]"
              >
                <span className="flex size-[30px] items-center justify-center rounded-full border border-border bg-surface font-mono text-[11px] font-medium text-fg transition-colors duration-[120ms] ease-zen hover:bg-active sm:size-[28px]">
                  {initials}
                </span>
              </button>

              {menuOpen && (
                <div
                  id="userPopover"
                  role="menu"
                  className="absolute top-[calc(100%+6px)] right-0 z-40 min-w-[196px] rounded-[10px] border border-border bg-card p-[6px] shadow-[var(--shadow-overlay)]"
                >
                  <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium tracking-[0.04em] text-fg-subtle">
                    Filter
                  </div>
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "notes", label: "Notes" },
                      { id: "tasks", label: "Tasks" },
                    ] as const
                  ).map((item) => {
                    const selected = tabMode === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setTabMode(item.id)
                          if (view === "important") setView("day")
                          setMenuOpen(false)
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between rounded-[6px] px-2.5 text-[13px] text-fg transition-colors duration-[120ms] ease-zen hover:bg-surface sm:min-h-[32px]"
                      >
                        <span>{item.label}</span>
                        {selected && (
                          <span className="font-mono text-[11px] text-signal">
                            On
                          </span>
                        )}
                      </button>
                    )
                  })}

                  <div className="my-1 border-t border-border-subtle" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowAllHours((prev) => !prev)
                      setMenuOpen(false)
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between rounded-[6px] px-2.5 text-[13px] text-fg transition-colors duration-[120ms] ease-zen hover:bg-surface sm:min-h-[32px]"
                  >
                    <span>Show all 24h</span>
                    <span
                      className={`font-mono text-[11px] ${
                        showAllHours ? "text-signal" : "text-fg-subtle"
                      }`}
                    >
                      {showAllHours ? "On" : "Off"}
                    </span>
                  </button>

                  <div className="my-1 border-t border-border-subtle" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      void (async () => {
                        if (settings?.hasPin && !unlocked) {
                          const ok = await askPin("check")
                          if (!ok) return
                        }
                        void askPin("manage")
                      })()
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between rounded-[6px] px-2.5 text-[13px] text-fg transition-colors duration-[120ms] ease-zen hover:bg-surface sm:min-h-[32px]"
                  >
                    <span>PIN Settings</span>
                  </button>

                  {settings?.hasPin && unlocked && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        lockVault()
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-[6px] px-2.5 text-[13px] text-fg transition-colors duration-[120ms] ease-zen hover:bg-surface sm:min-h-[32px]"
                    >
                      <span>Lock vault</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    disabled={exporting}
                    onClick={() => void handleExport()}
                    className="flex min-h-[44px] w-full items-center justify-between rounded-[6px] px-2.5 text-[13px] text-fg transition-colors duration-[120ms] ease-zen hover:bg-surface disabled:opacity-50 sm:min-h-[32px]"
                  >
                    <span>{exporting ? "Exporting..." : "Export"}</span>
                  </button>

                  <div className="my-1 border-t border-border-subtle" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      void signOut({ redirectUrl: "/" })
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between rounded-[6px] px-2.5 text-[13px] text-fg-muted transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:min-h-[32px]"
                  >
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main
        className="mx-auto w-full max-w-[620px] px-[16px] pt-[32px] pb-[112px] sm:px-[18px] sm:pt-[44px] sm:pb-[128px]"
        onTouchStart={(e) => {
          touchX.current = e.changedTouches[0]?.clientX ?? 0
        }}
        onTouchEnd={(e) => {
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchX.current
          if (Math.abs(dx) > 48 && view !== "important") shift(dx < 0 ? 1 : -1)
        }}
      >
        {notes === undefined || tasks === undefined ? (
          <ZenLoadingLines />
        ) : (
          <>
            {view === "day" && (
              <DayView
                notes={dayNotes}
                tasks={allTasks}
                tabMode={tabMode}
                cursor={cursor}
                nowTick={nowTick}
                showAllHours={showAllHours}
                onToggleAllHours={() => setShowAllHours((prev) => !prev)}
                onResetFilter={() => setTabMode("all")}
                onWrite={openNew}
                onStar={toggleStar}
                onOpen={openEdit}
                onViewer={(l, i) => setViewer({ list: l, index: i })}
                unlocked={unlocked}
                onToggleTask={handleToggleTask}
                onToggleTaskDone={handleToggleTaskDone}
                onRolloverTask={handleRolloverTask}
                onOpenTask={openEditTask}
              />
            )}
            {view === "month" && (
              <MonthView
                cursor={cursor}
                notes={all}
                tasks={allTasks}
                tabMode={tabMode}
                activeOnly={monthActiveOnly}
                onToggleActiveOnly={() => setMonthActiveOnly((prev) => !prev)}
                onResetFilter={() => setTabMode("all")}
                onDrill={(d) => drill("day", d)}
                unlocked={unlocked}
              />
            )}
            {view === "year" && (
              <YearView
                cursor={cursor}
                notes={all}
                tasks={allTasks}
                tabMode={tabMode}
                onResetFilter={() => setTabMode("all")}
                onDrill={(d) => drill("month", d)}
                unlocked={unlocked}
              />
            )}
            {view === "important" && (
              <ImportantView
                notes={importantNotes}
                hasPin={Boolean(settings?.hasPin)}
                unlocked={unlocked}
                onLock={lockVault}
                onUnlockPin={verifyAndUnlock}
                onForgotPin={() => {
                  void askPin("reset")
                }}
                onStar={toggleStar}
                onOpen={openEdit}
                onViewer={(l, i) => setViewer({ list: l, index: i })}
                onToggleTask={handleToggleTask}
              />
            )}
          </>
        )}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-[20px] z-20 mx-auto flex w-full max-w-[880px] justify-end px-[20px] sm:bottom-[24px] sm:px-[24px]">
        <button
          type="button"
          onClick={openNew}
          aria-label="New entry"
          className="fab pointer-events-auto flex size-[48px] items-center justify-center rounded-full border border-white/12 bg-surface text-fg shadow-[var(--shadow-overlay)] transition-all duration-[120ms] ease-zen hover:bg-active active:scale-[0.98] active:duration-[100ms] sm:size-[44px]"
        >
          <Plus className="size-5" />
        </button>
      </div>

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-[24px] left-1/2 z-50 -translate-x-1/2 rounded-[8px] border border-border bg-card px-3.5 py-2 text-[13px] whitespace-nowrap text-fg shadow-[var(--shadow-overlay)] transition-opacity duration-[140ms] ease-zen sm:bottom-[28px]"
        >
          {toastMsg}
        </div>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          className="w-full max-w-[560px] rounded-t-[10px] border-t border-border bg-card p-[18px_16px_22px] shadow-[var(--shadow-overlay)] sm:w-[min(560px,94%)] sm:rounded-[10px] sm:border sm:p-[20px]"
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            setSheetOpen(false)
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault()
              if (composerKind === "task") void saveTask()
              else void saveNote()
            }
          }}
        >
          <SheetTitle className="sr-only">
            {composerKind === "task" ? "Task" : "Note"}
          </SheetTitle>

          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            aria-label="Close composer"
            className="absolute top-1.5 right-1.5 inline-flex size-[44px] items-center justify-center rounded-[6px] text-fg-subtle transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:top-3 sm:right-3 sm:size-[28px]"
          >
            <X className="size-4" />
          </button>

          {composerKind === "note" ? (
            <div>
              <textarea
                ref={textareaRef}
                autoFocus
                className="min-h-[140px] max-h-[50vh] w-full resize-none border-0 bg-transparent pr-9 text-[16px] leading-[1.6] text-fg outline-none placeholder:text-fg-ghost"
                placeholder="type a thought..."
                value={draftBody}
                onChange={(e) => {
                  setDraftBody(e.target.value)
                  if (composerError) setComposerError("")
                }}
              />

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => void onFiles(e.target.files)}
              />

              {draftPhotos.length > 0 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {draftPhotos.map((p, i) => (
                    <div
                      key={`${p.url}-${i}`}
                      className="relative size-14 flex-none overflow-hidden rounded-[8px] bg-bg-well"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.url}
                        alt=""
                        className="h-full w-full cursor-pointer object-cover"
                        onClick={() => pickPhotos(i)}
                      />
                      <button
                        type="button"
                        onClick={() => removeDraftPhoto(i)}
                        aria-label="Remove photo"
                        className="absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-bg-well/90 text-fg"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <textarea
                ref={textareaRef}
                autoFocus
                className="min-h-[140px] max-h-[50vh] w-full resize-none border-0 bg-transparent pr-9 text-[16px] leading-[1.6] text-fg outline-none placeholder:text-fg-ghost"
                placeholder="Task title"
                value={taskTitle}
                onChange={(e) => {
                  setTaskTitle(e.target.value)
                  if (composerError) setComposerError("")
                }}
              />

              <input
                type="text"
                className="mt-1 w-full border-0 border-b border-border bg-transparent py-2 text-[14px] text-fg outline-none placeholder:text-fg-ghost focus:border-signal"
                placeholder="Optional detail"
                value={taskDetail}
                onChange={(e) => setTaskDetail(e.target.value)}
              />

              <div className="mt-3 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setOpenPicker((prev) => (prev === "date" ? null : "date"))
                  }
                  className={`inline-flex min-h-[44px] items-center gap-2 border-b text-left font-mono text-[12px] tabular-nums transition-colors duration-[120ms] ease-zen sm:min-h-[34px] ${
                    openPicker === "date"
                      ? "border-signal text-fg"
                      : "border-border text-fg-muted hover:text-fg"
                  }`}
                >
                  <Calendar className="size-3.5 shrink-0 text-fg-subtle" />
                  <span className="truncate">{formatPickerDate(taskDate)}</span>
                </button>

                <div
                  className={`flex min-h-[44px] items-center justify-between border-b transition-colors duration-[120ms] ease-zen sm:min-h-[34px] ${
                    openPicker === "time"
                      ? "border-signal text-fg"
                      : "border-border text-fg-muted"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenPicker((prev) => (prev === "time" ? null : "time"))
                    }
                    className="inline-flex h-full min-w-0 flex-1 items-center gap-2 text-left font-mono text-[12px] tabular-nums hover:text-fg"
                  >
                    <Clock className="size-3.5 shrink-0 text-fg-subtle" />
                    <span className="truncate">{taskTime || "Anytime"}</span>
                  </button>
                  {taskTime && (
                    <button
                      type="button"
                      onClick={() => setTaskTime("")}
                      aria-label="Clear time"
                      className="inline-flex size-[32px] items-center justify-center rounded-[6px] text-fg-subtle hover:bg-surface hover:text-fg sm:size-[24px]"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {openPicker === "date" && (
                <ZenDatePanel
                  value={taskDate}
                  onSelect={(next) => {
                    setTaskDate(next)
                    setOpenPicker(null)
                  }}
                />
              )}

              {openPicker === "time" && (
                <ZenTimePanel
                  value={taskTime}
                  onSelect={(next) => {
                    setTaskTime(next)
                    setOpenPicker(null)
                  }}
                />
              )}
            </div>
          )}

          {composerError && (
            <p className="mt-3 text-[12px] text-err">{composerError}</p>
          )}

          {confirmDelete ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
              <span className="text-[13px] text-fg-muted">
                {editTaskId ? "Delete this task?" : "Delete this note?"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex min-h-[44px] items-center rounded-[6px] px-3 text-[13px] text-fg-muted transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:min-h-[34px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmDeleteEntry()}
                  className="inline-flex min-h-[44px] items-center rounded-[6px] bg-err px-3.5 text-[13px] font-medium text-[#0f1016] transition-opacity duration-[120ms] ease-zen hover:opacity-90 active:scale-[0.98] sm:min-h-[34px]"
                >
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
              <div className="flex flex-wrap items-center gap-1">
                {composerKind === "note" && (
                  <button
                    type="button"
                    onClick={() => pickPhotos(-1)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] text-fg-muted transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:min-h-[32px]"
                  >
                    <ImagePlus className="size-4" />
                    <span>
                      {draftPhotos.length
                        ? `${draftPhotos.length} ${draftPhotos.length === 1 ? "photo" : "photos"}`
                        : "Add photo"}
                    </span>
                  </button>
                )}

                {!editId && !editTaskId && (
                  <button
                    type="button"
                    onClick={toggleComposerKind}
                    className={`inline-flex min-h-[44px] items-center rounded-[6px] px-2.5 text-[12px] transition-colors duration-[120ms] ease-zen sm:min-h-[32px] ${
                      composerKind === "task"
                        ? "bg-surface text-signal"
                        : "text-fg-muted hover:bg-surface hover:text-fg"
                    }`}
                  >
                    Make task
                  </button>
                )}

                {composerKind === "note" && (
                  <button
                    type="button"
                    onClick={() => void toggleDraftStar()}
                    aria-label={draftImportant ? "Unstar note" : "Star note"}
                    className={`inline-flex size-[44px] items-center justify-center rounded-[6px] transition-colors duration-[120ms] ease-zen hover:bg-surface sm:size-[32px] ${
                      draftImportant
                        ? "text-signal"
                        : "text-fg-subtle hover:text-fg"
                    }`}
                  >
                    <Star
                      className="size-4"
                      fill={draftImportant ? "currentColor" : "none"}
                    />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {canMoveComposerTask && (
                  <button
                    type="button"
                    onClick={async () => {
                      const id = editTaskId
                      if (!id) return
                      const currentDate = editTaskDate || taskDate || todayStr
                      const baseDate =
                        currentDate < todayStr ? todayStr : currentDate
                      const nextDate = nextCalendarDay(baseDate)
                      try {
                        await rolloverTaskTomorrow({
                          id: id as any,
                          todayDate: todayStr,
                        })
                        setSheetOpen(false)
                        showToast(`Moved to ${formatShortDate(nextDate)}`)
                      } catch {
                        showToast("Move failed")
                      }
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-[6px] px-2.5 text-[12px] text-fg-muted transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:min-h-[32px]"
                  >
                    Move to tomorrow
                  </button>
                )}

                {(editId || editTaskId) && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex min-h-[44px] items-center rounded-[6px] px-2.5 text-[12px] text-err transition-colors duration-[120ms] ease-zen hover:bg-surface sm:min-h-[32px]"
                  >
                    Delete
                  </button>
                )}

                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void (composerKind === "task" ? saveTask() : saveNote())
                  }
                  className="inline-flex min-h-[44px] items-center rounded-[6px] bg-stone px-4 text-[13px] font-medium text-stone-fg transition-all duration-[120ms] ease-zen hover:opacity-90 active:scale-[0.98] disabled:opacity-50 sm:min-h-[34px]"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={pinOpen} onOpenChange={(o) => !o && closePin(false)}>
        <DialogContent
          className="w-[min(340px,92%)] max-w-[340px] rounded-[10px] border border-border bg-card p-5 shadow-[var(--shadow-overlay)]"
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            closePin(false)
          }}
        >
          <DialogTitle className="text-[16px] font-medium tracking-[-0.02em] text-fg">
            {pinMode === "set"
              ? "Set PIN"
              : pinMode === "check"
                ? "PIN"
                : pinMode === "reset"
                  ? "Reset PIN"
                  : "PIN Settings"}
          </DialogTitle>
          <p className="mt-1.5 text-[13px] text-fg-muted">
            {pinMode === "set"
              ? "Four characters or more."
              : pinMode === "check"
                ? "Enter your PIN."
                : pinMode === "reset"
                  ? activePinHash
                    ? "Enter a new PIN or remove it."
                    : "Enter a new PIN."
                  : settings?.hasPin
                    ? "Change or remove your PIN."
                    : "Set a PIN of four characters or more."}
          </p>

          <input
            type="password"
            inputMode="numeric"
            autoFocus
            aria-label="PIN"
            className="mt-5 w-full border-0 border-b border-border bg-transparent pb-2 text-center font-mono text-[20px] tracking-[0.4em] text-fg outline-none focus:border-signal"
            value={pinValue}
            onChange={(e) => {
              setPinValue(e.target.value)
              if (pinError) setPinError("")
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                void submitPin()
              }
            }}
          />

          {pinError && <p className="mt-2 text-[12px] text-err">{pinError}</p>}

          {pinMode === "check" && (
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setPinMode("reset")
                  setPinValue("")
                  setPinError("")
                }}
                className="inline-flex min-h-[44px] items-center text-[12px] text-fg-subtle underline underline-offset-4 hover:text-fg sm:min-h-[28px]"
              >
                Forgot PIN?
              </button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (pinMode === "reset") {
                  setPinMode("check")
                  setPinValue("")
                  setPinError("")
                } else {
                  closePin(false)
                }
              }}
              className="inline-flex min-h-[44px] items-center rounded-[6px] px-3 text-[13px] text-fg-muted transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:min-h-[34px]"
            >
              {pinMode === "reset" ? "Back" : "Cancel"}
            </button>

            {((pinMode === "reset" && Boolean(activePinHash)) ||
              (pinMode === "manage" && settings?.hasPin)) && (
              <button
                type="button"
                onClick={() => void handleRemovePin()}
                className="inline-flex min-h-[44px] items-center rounded-[6px] px-3 text-[13px] text-err transition-colors duration-[120ms] ease-zen hover:bg-surface sm:min-h-[34px]"
              >
                Remove
              </button>
            )}

            <button
              type="button"
              onClick={() => void submitPin()}
              className="inline-flex min-h-[44px] items-center rounded-[6px] bg-stone px-4 text-[13px] font-medium text-stone-fg transition-all duration-[120ms] ease-zen hover:opacity-90 active:scale-[0.98] sm:min-h-[34px]"
            >
              {pinMode === "check" ? "Unlock" : "Save"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false)
          }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[rgba(20,20,27,0.92)] px-4 pt-[84px]"
        >
          <div className="w-full max-w-[560px]">
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <Search className="size-[18px] shrink-0 text-fg-subtle" />
              <input
                ref={searchInputRef}
                autoFocus
                type="text"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 border-0 bg-transparent text-[18px] text-fg outline-none placeholder:text-fg-ghost"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="inline-flex size-[44px] shrink-0 items-center justify-center rounded-[6px] text-fg-subtle transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:size-[32px]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[calc(100vh-180px)] overflow-y-auto">
              {searchQuery.trim() &&
                matchingTasks.length === 0 &&
                matchingNotes.length === 0 && (
                  <p className="py-6 text-[13px] text-fg-subtle">No matches</p>
                )}

              {matchingTasks.length > 0 && (
                <section className="mb-6">
                  <h2 className="mb-1.5 text-[11px] font-medium tracking-[0.04em] text-fg-subtle">
                    Tasks
                  </h2>
                  <div>
                    {matchingTasks.map((task) => (
                      <button
                        key={task._id}
                        type="button"
                        onClick={() => {
                          setCursor(parseLocalDate(task.date))
                          setView("day")
                          if (tabMode === "notes") setTabMode("all")
                          setSearchOpen(false)
                        }}
                        className="flex w-full items-start gap-3 rounded-[8px] border-b border-border-subtle px-2 py-3 text-left transition-colors duration-[120ms] ease-zen last:border-b-0 hover:border-transparent hover:bg-card"
                      >
                        <span
                          className={`mt-0.5 flex size-[16px] shrink-0 items-center justify-center rounded-[4px] ${
                            task.done
                              ? "bg-ok text-signal-fg"
                              : "shadow-[inset_0_0_0_1px_rgba(255,255,255,0.24)]"
                          }`}
                        >
                          {task.done && <Check className="size-3 stroke-[2.5]" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`text-[14.5px] leading-[1.45] break-words ${
                                task.done
                                  ? "text-fg-subtle line-through"
                                  : "text-fg"
                              }`}
                            >
                              {highlightMatch(task.title, searchQuery)}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-fg-subtle tabular-nums">
                              {formatShortDate(task.date)}
                              {task.time ? `, ${task.time}` : ""}
                            </span>
                          </div>
                          {task.detail && (
                            <p className="mt-0.5 line-clamp-1 text-[13px] text-fg-muted">
                              {highlightMatch(task.detail, searchQuery)}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {matchingNotes.length > 0 && (
                <section>
                  <h2 className="mb-1.5 text-[11px] font-medium tracking-[0.04em] text-fg-subtle">
                    Notes
                  </h2>
                  <div>
                    {matchingNotes.map((note) => (
                      <button
                        key={note._id}
                        type="button"
                        onClick={() => {
                          setCursor(new Date(note.createdAt))
                          setView("day")
                          if (tabMode === "tasks") setTabMode("all")
                          setSearchOpen(false)
                        }}
                        className="flex w-full flex-col gap-1 rounded-[8px] border-b border-border-subtle px-2 py-3 text-left transition-colors duration-[120ms] ease-zen last:border-b-0 hover:border-transparent hover:bg-card"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-fg-subtle tabular-nums">
                          <span>{fmtDateAndTime(note.createdAt)}</span>
                          {note.important && (
                            <Star
                              className="size-3.5 text-signal"
                              fill="currentColor"
                            />
                          )}
                        </div>
                        <p className="line-clamp-2 text-[14.5px] leading-[1.5] text-fg">
                          {note.body
                            ? highlightMatch(note.body, searchQuery)
                            : "Photo"}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}

      {viewer && (
        <Viewer
          list={viewer.list}
          index={viewer.index}
          onClose={() => setViewer(null)}
          onNav={(i) => setViewer((v) => (v ? { ...v, index: i } : v))}
        />
      )}
    </div>
  )
}

function ZenLoadingLines() {
  return (
    <div
      aria-label="Loading"
      aria-busy="true"
      className="space-y-6 pt-4"
    >
      <div className="zen-shimmer h-[1px] w-[76%]" />
      <div className="zen-shimmer h-[1px] w-[58%]" />
      <div className="zen-shimmer h-[1px] w-[42%]" />
    </div>
  )
}

function PageSkeleton() {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="h-[48px] border-b border-border-subtle bg-bg" />
      <main className="mx-auto w-full max-w-[620px] px-[16px] pt-[32px] pb-[112px] sm:px-[18px] sm:pt-[44px] sm:pb-[128px]">
        <ZenLoadingLines />
      </main>
    </div>
  )
}

function TitleRow({
  title,
  count,
  tabMode,
  onResetFilter,
  right,
}: {
  title: string
  count?: number
  tabMode?: TabMode
  onResetFilter?: () => void
  right?: ReactNode
}) {
  return (
    <div className="mb-8 flex items-baseline justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-baseline gap-2.5">
        <h1 className="text-[23px] leading-[1.18] font-normal tracking-[-0.025em] text-fg sm:text-[28px]">
          {title}
        </h1>
        {typeof count === "number" && count > 0 && (
          <span className="font-mono text-[12px] text-fg-subtle tabular-nums">
            {count}
          </span>
        )}
        {tabMode && tabMode !== "all" && onResetFilter && (
          <button
            type="button"
            onClick={onResetFilter}
            aria-label={`Clear ${tabMode === "notes" ? "Notes" : "Tasks"} filter`}
            className="inline-flex min-h-[44px] items-center rounded-[6px] px-1.5 text-[12px] font-medium text-signal transition-opacity duration-[120ms] ease-zen hover:opacity-80 sm:min-h-[24px]"
          >
            {tabMode === "notes" ? "Notes" : "Tasks"}
          </button>
        )}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  )
}

function PhotoGrid({
  urls,
  noteId,
  onViewer,
}: {
  urls: string[]
  noteId: string
  onViewer: (list: string[], i: number) => void
}) {
  if (!urls.length) return null
  return (
    <div className="mt-2.5 grid gap-[8px] [grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))]">
      {urls.map((u, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${noteId}-${i}`}
          src={u}
          alt=""
          loading="lazy"
          onClick={(e) => {
            e.stopPropagation()
            onViewer(urls, i)
          }}
          className="h-[200px] w-full cursor-zoom-in rounded-[8px] object-cover transition-opacity duration-[180ms] ease-zen hover:opacity-90"
        />
      ))}
    </div>
  )
}

function NoteRow({
  note,
  timestamp,
  onStar,
  onOpen,
  onViewer,
  unlocked,
  onToggleTask,
}: {
  note: Note
  timestamp?: string
  onStar: (n: Note) => void
  onOpen: (n: Note) => void
  onViewer: (list: string[], i: number) => void
  unlocked: boolean
  onToggleTask?: (note: Note, taskIndex: number) => void
}) {
  const isLocked = Boolean(note.isLocked ?? (note.important && !unlocked))
  return (
    <div
      onClick={() => onOpen(note)}
      className="group relative cursor-pointer rounded-[8px] border-b border-border-subtle px-3 py-3 transition-colors duration-[120ms] ease-zen last:border-b-0 hover:border-transparent hover:bg-card"
    >
      {timestamp && (
        <span className="pointer-events-none absolute top-[14px] -left-[54px] w-[44px] text-right font-mono text-[11px] text-fg-subtle tabular-nums sm:-left-[62px] sm:w-[50px]">
          {timestamp}
        </span>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 text-[15px] leading-[1.62] text-fg">
          {isLocked ? (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-fg-subtle">
              <Lock className="size-3.5 shrink-0" />
              <span>Locked note</span>
            </span>
          ) : note.body.trim() ? (
            <Markdown
              content={note.body}
              className="space-y-1.5 text-[15px] leading-[1.62]"
              onToggleTask={
                onToggleTask
                  ? (taskIndex) => onToggleTask(note, taskIndex)
                  : undefined
              }
            />
          ) : (
            <span className="text-[13px] text-fg-subtle">Photo</span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onStar(note)
          }}
          aria-label={note.important ? "Unstar note" : "Star note"}
          className={`-my-2 -mr-2 flex size-[44px] flex-none items-center justify-center rounded-[6px] transition-opacity duration-[120ms] ease-zen sm:m-0 sm:size-[28px] ${
            isLocked
              ? "text-fg-subtle opacity-100"
              : note.important
                ? "text-signal opacity-100"
                : "text-fg-subtle opacity-40 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
          }`}
        >
          {isLocked ? (
            <Lock className="size-3.5" />
          ) : (
            <Star
              className="size-3.5"
              fill={note.important ? "currentColor" : "none"}
            />
          )}
        </button>
      </div>

      {!isLocked && (
        <PhotoGrid
          urls={note.photoUrls}
          noteId={note._id}
          onViewer={onViewer}
        />
      )}
    </div>
  )
}

function TaskRow({
  task,
  todayStr,
  showShortDate,
  timestamp,
  onToggleDone,
  onRollover,
  onOpen,
}: {
  task: Task
  todayStr: string
  showShortDate?: boolean
  timestamp?: string
  onToggleDone: (task: Task) => void
  onRollover: (task: Task) => void
  onOpen: (task: Task) => void
}) {
  const canRollover = !task.done && task.date <= todayStr

  return (
    <div
      onClick={() => onOpen(task)}
      className="group relative cursor-pointer rounded-[8px] border-b border-border-subtle px-3 py-3 transition-colors duration-[120ms] ease-zen last:border-b-0 hover:border-transparent hover:bg-card"
    >
      {timestamp && (
        <span className="pointer-events-none absolute top-[14px] -left-[54px] w-[44px] text-right font-mono text-[11px] text-fg-subtle tabular-nums sm:-left-[62px] sm:w-[50px]">
          {timestamp}
        </span>
      )}
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={task.done}
          aria-label={task.done ? "Mark task incomplete" : "Mark task complete"}
          onClick={(e) => {
            e.stopPropagation()
            onToggleDone(task)
          }}
          className={`relative mt-0.5 flex size-[20px] shrink-0 items-center justify-center rounded-[4px] transition-all duration-[120ms] ease-zen before:absolute before:-inset-[12px] before:content-[''] active:scale-[0.98] sm:size-[16px] sm:before:hidden ${
            task.done
              ? "bg-ok text-signal-fg"
              : "bg-transparent shadow-[inset_0_0_0_1px_rgba(255,255,255,0.24)] hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.4)]"
          }`}
        >
          {task.done && <Check className="size-3 stroke-[2.5]" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`min-w-0 flex-1 text-[14.5px] leading-[1.45] break-words ${
                task.done ? "text-fg-subtle line-through" : "text-fg"
              }`}
            >
              {task.title}
            </span>

            <div className="flex shrink-0 items-center gap-1.5">
              {showShortDate && (
                <span className="font-mono text-[11px] text-fg-subtle tabular-nums">
                  {formatShortDate(task.date)}
                </span>
              )}
              {canRollover && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRollover(task)
                  }}
                  title="Move to tomorrow"
                  aria-label="Move task to tomorrow"
                  className="hidden size-[24px] items-center justify-center rounded-[6px] text-fg-subtle opacity-0 transition-all duration-[120ms] ease-zen hover:bg-surface hover:text-fg focus-visible:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:inline-flex [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100"
                >
                  <ArrowRight className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {task.detail && (
            <p
              className={`mt-0.5 text-[13px] leading-[1.5] whitespace-pre-wrap break-words text-fg-muted ${
                task.done ? "opacity-60" : ""
              }`}
            >
              {task.detail}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function NowAnchor({ timeLabel }: { timeLabel: string }) {
  return (
    <div className="relative flex items-center py-2.5">
      <span
        aria-hidden="true"
        className="absolute top-1/2 left-[-3px] size-[5px] -translate-y-1/2 rounded-full bg-signal"
      />
      <span className="pl-3 pr-2.5 font-mono text-[11px] whitespace-nowrap text-signal tabular-nums">
        Now {timeLabel}
      </span>
      <span aria-hidden="true" className="h-[1px] flex-1 bg-signal-line" />
    </div>
  )
}

function DayView({
  notes,
  tasks,
  tabMode,
  cursor,
  nowTick,
  showAllHours,
  onToggleAllHours,
  onResetFilter,
  onWrite,
  onStar,
  onOpen,
  onViewer,
  unlocked,
  onToggleTask,
  onToggleTaskDone,
  onRolloverTask,
  onOpenTask,
}: {
  notes: Note[]
  tasks: Task[]
  tabMode: TabMode
  cursor: Date
  nowTick: number
  showAllHours: boolean
  onToggleAllHours: () => void
  onResetFilter: () => void
  onWrite: () => void
  onStar: (n: Note) => void
  onOpen: (n: Note) => void
  onViewer: (list: string[], i: number) => void
  unlocked: boolean
  onToggleTask?: (note: Note, taskIndex: number) => void
  onToggleTaskDone: (task: Task) => void
  onRolloverTask: (task: Task) => void
  onOpenTask: (task: Task) => void
}) {
  const nowDate = useMemo(() => new Date(nowTick), [nowTick])
  const todayStr = toLocalDateStr(nowDate)
  const cursorDateStr = toLocalDateStr(cursor)
  const isToday = cursorDateStr === todayStr
  const nowHour = nowDate.getHours()
  const nowMinute = nowDate.getMinutes()
  const nowTotalMins = nowHour * 60 + nowMinute
  const nowTimeLabel = `${String(nowHour).padStart(2, "0")}:${String(nowMinute).padStart(2, "0")}`

  const nowRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    nowRef.current?.scrollIntoView({ block: "center" })
  }, [cursor, showAllHours])

  const earlierTasks = useMemo(() => {
    if (tabMode === "notes" || !isToday) return []
    return tasks
      .filter((t) => !t.done && t.date < todayStr)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          (a.time ?? "").localeCompare(b.time ?? "") ||
          a.createdAt - b.createdAt
      )
  }, [tasks, tabMode, isToday, todayStr])

  const anytimeTasks = useMemo(() => {
    if (tabMode === "notes") return []
    return tasks
      .filter((t) => t.date === cursorDateStr && !t.time)
      .sort((a, b) => a.createdAt - b.createdAt)
  }, [tasks, tabMode, cursorDateStr])

  const dayTimedTasks = useMemo(() => {
    if (tabMode === "notes") return []
    return tasks
      .filter((t) => t.date === cursorDateStr && Boolean(t.time))
      .sort(
        (a, b) =>
          (a.time ?? "").localeCompare(b.time ?? "") ||
          a.createdAt - b.createdAt
      )
  }, [tasks, tabMode, cursorDateStr])

  const visibleNotes = useMemo(
    () => (tabMode === "tasks" ? [] : notes),
    [notes, tabMode]
  )

  const timelineItems = useMemo(() => {
    type TimelineItem =
      | { kind: "note"; sortMins: number; createdAt: number; note: Note }
      | { kind: "task"; sortMins: number; createdAt: number; task: Task }
      | { kind: "now"; sortMins: number; createdAt: number }

    const items: TimelineItem[] = []
    for (const n of visibleNotes) {
      const d = new Date(n.createdAt)
      items.push({
        kind: "note",
        sortMins: d.getHours() * 60 + d.getMinutes(),
        createdAt: n.createdAt,
        note: n,
      })
    }
    for (const t of dayTimedTasks) {
      const [hh, mm] = (t.time ?? "00:00").split(":").map(Number)
      items.push({
        kind: "task",
        sortMins: (hh ?? 0) * 60 + (mm ?? 0),
        createdAt: t.createdAt,
        task: t,
      })
    }
    if (isToday) {
      items.push({
        kind: "now",
        sortMins: nowTotalMins,
        createdAt: Number.MAX_SAFE_INTEGER,
      })
    }
    return items.sort(
      (a, b) => a.sortMins - b.sortMins || a.createdAt - b.createdAt
    )
  }, [visibleNotes, dayTimedTasks, isToday, nowTotalMins])

  const dayCount =
    earlierTasks.length +
    anytimeTasks.length +
    dayTimedTasks.length +
    visibleNotes.length
  const heading = `${DOW_FULL[cursor.getDay()] ?? ""}, ${MONTHS_FULL[cursor.getMonth()] ?? ""} ${cursor.getDate()}`
  const isEmptyNonToday = !isToday && !showAllHours && dayCount === 0

  return (
    <div>
      <TitleRow
        title={heading}
        count={dayCount}
        tabMode={tabMode}
        onResetFilter={onResetFilter}
      />

      {isEmptyNonToday ? (
        <div className="py-10">
          <p className="text-[14px] text-fg-subtle">Quiet day.</p>
          <button
            type="button"
            onClick={onWrite}
            className="mt-2 inline-flex min-h-[44px] items-center text-[13px] font-medium text-signal transition-opacity duration-[120ms] ease-zen hover:opacity-80 sm:min-h-[32px]"
          >
            Write
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {earlierTasks.length > 0 && (
            <section>
              <h2 className="mb-1.5 text-[11px] font-medium tracking-[0.04em] text-fg-subtle">
                Earlier
              </h2>
              <div className="ml-[54px] border-l border-rail-line pl-1 sm:ml-[62px]">
                {earlierTasks.map((task) => (
                  <TaskRow
                    key={task._id}
                    task={task}
                    todayStr={todayStr}
                    showShortDate
                    timestamp={task.time}
                    onToggleDone={onToggleTaskDone}
                    onRollover={onRolloverTask}
                    onOpen={onOpenTask}
                  />
                ))}
              </div>
            </section>
          )}

          {anytimeTasks.length > 0 && (
            <section>
              <h2 className="mb-1.5 text-[11px] font-medium tracking-[0.04em] text-fg-subtle">
                Anytime
              </h2>
              <div className="ml-[54px] border-l border-rail-line pl-1 sm:ml-[62px]">
                {anytimeTasks.map((task) => (
                  <TaskRow
                    key={task._id}
                    task={task}
                    todayStr={todayStr}
                    onToggleDone={onToggleTaskDone}
                    onRollover={onRolloverTask}
                    onOpen={onOpenTask}
                  />
                ))}
              </div>
            </section>
          )}

          {(showAllHours || timelineItems.length > 0) && (
            <section>
              <h2 className="mb-1.5 text-[11px] font-medium tracking-[0.04em] text-fg-subtle">
                {showAllHours ? "24h" : isToday ? "Today" : "Day"}
              </h2>
              <div className="relative ml-[54px] border-l border-rail-line pl-1 sm:ml-[62px]">
                {showAllHours
                  ? Array.from({ length: 24 }, (_, h) => {
                      const hourNotes = visibleNotes.filter(
                        (n) => new Date(n.createdAt).getHours() === h
                      )
                      const hourTasks = dayTimedTasks.filter(
                        (t) => Number((t.time ?? "00:00").split(":")[0]) === h
                      )
                      const isNowHour = isToday && h === nowHour
                      const hasItems =
                        hourNotes.length > 0 || hourTasks.length > 0
                      const hourEntries: Array<
                        | {
                            kind: "note"
                            sortMins: number
                            createdAt: number
                            note: Note
                          }
                        | {
                            kind: "task"
                            sortMins: number
                            createdAt: number
                            task: Task
                          }
                        | { kind: "now"; sortMins: number; createdAt: number }
                      > = []
                      for (const n of hourNotes) {
                        const d = new Date(n.createdAt)
                        hourEntries.push({
                          kind: "note",
                          sortMins: d.getHours() * 60 + d.getMinutes(),
                          createdAt: n.createdAt,
                          note: n,
                        })
                      }
                      for (const t of hourTasks) {
                        const [hh, mm] = (t.time ?? "00:00")
                          .split(":")
                          .map(Number)
                        hourEntries.push({
                          kind: "task",
                          sortMins: (hh ?? 0) * 60 + (mm ?? 0),
                          createdAt: t.createdAt,
                          task: t,
                        })
                      }
                      if (isNowHour) {
                        hourEntries.push({
                          kind: "now",
                          sortMins: nowTotalMins,
                          createdAt: Number.MAX_SAFE_INTEGER,
                        })
                      }
                      hourEntries.sort(
                        (a, b) =>
                          a.sortMins - b.sortMins || a.createdAt - b.createdAt
                      )

                      return (
                        <div
                          key={h}
                          ref={isNowHour ? nowRef : undefined}
                          className={`relative scroll-mt-24 ${
                            hasItems || isNowHour ? "py-0.5" : "min-h-[36px]"
                          }`}
                        >
                          <span
                            className={`pointer-events-none absolute top-[10px] -left-[54px] w-[44px] text-right font-mono text-[11px] tabular-nums sm:-left-[62px] sm:w-[50px] ${
                              hasItems || isNowHour
                                ? "text-fg-subtle"
                                : "text-fg-ghost"
                            }`}
                          >
                            {fmtHour24(h)}
                          </span>
                          {hourEntries.map((entry) => {
                            if (entry.kind === "now") {
                              return (
                                <NowAnchor
                                  key="now-anchor"
                                  timeLabel={nowTimeLabel}
                                />
                              )
                            }
                            if (entry.kind === "task") {
                              return (
                                <TaskRow
                                  key={entry.task._id}
                                  task={entry.task}
                                  todayStr={todayStr}
                                  onToggleDone={onToggleTaskDone}
                                  onRollover={onRolloverTask}
                                  onOpen={onOpenTask}
                                />
                              )
                            }
                            return (
                              <NoteRow
                                key={entry.note._id}
                                note={entry.note}
                                onStar={onStar}
                                onOpen={onOpen}
                                onViewer={onViewer}
                                unlocked={unlocked}
                                onToggleTask={onToggleTask}
                              />
                            )
                          })}
                        </div>
                      )
                    })
                  : timelineItems.map((entry) => {
                      if (entry.kind === "now") {
                        return (
                          <div
                            key="now-anchor"
                            ref={nowRef}
                            className="scroll-mt-24"
                          >
                            <NowAnchor timeLabel={nowTimeLabel} />
                          </div>
                        )
                      }
                      if (entry.kind === "task") {
                        return (
                          <TaskRow
                            key={entry.task._id}
                            task={entry.task}
                            todayStr={todayStr}
                            timestamp={entry.task.time}
                            onToggleDone={onToggleTaskDone}
                            onRollover={onRolloverTask}
                            onOpen={onOpenTask}
                          />
                        )
                      }
                      return (
                        <NoteRow
                          key={entry.note._id}
                          note={entry.note}
                          timestamp={fmtTime24(entry.note.createdAt)}
                          onStar={onStar}
                          onOpen={onOpen}
                          onViewer={onViewer}
                          unlocked={unlocked}
                          onToggleTask={onToggleTask}
                        />
                      )
                    })}
              </div>
            </section>
          )}
        </div>
      )}

      <div className="mt-8">
        <button
          type="button"
          onClick={onToggleAllHours}
          className="inline-flex min-h-[44px] items-center font-mono text-[11px] text-fg-subtle transition-colors duration-[120ms] ease-zen hover:text-fg sm:min-h-[32px]"
        >
          {showAllHours ? "Collapse empty hours" : "Show all 24h"}
        </button>
      </div>
    </div>
  )
}

function getPreviewText(
  notes: Note[],
  tasks: Task[],
  tabMode: TabMode,
  unlocked: boolean
): { text: string; locked: boolean } {
  if (tabMode === "tasks") {
    const pick = tasks.find((t) => !t.done) ?? tasks[0]
    return { text: pick?.title ?? "", locked: false }
  }
  if (notes.length > 0) {
    const first = notes[0]!
    if (first.isLocked || (first.important && !unlocked)) {
      return { text: "Locked note", locked: true }
    }
    const line = first.body.trim().split("\n")[0]?.trim()
    return { text: line || "Photo", locked: false }
  }
  const pick = tasks.find((t) => !t.done) ?? tasks[0]
  return { text: pick?.title ?? "", locked: false }
}

function MonthView({
  cursor,
  notes,
  tasks,
  tabMode,
  activeOnly,
  onToggleActiveOnly,
  onResetFilter,
  onDrill,
  unlocked,
}: {
  cursor: Date
  notes: Note[]
  tasks: Task[]
  tabMode: TabMode
  activeOnly: boolean
  onToggleActiveOnly: () => void
  onResetFilter: () => void
  onDrill: (d: Date) => void
  unlocked: boolean
}) {
  const y = cursor.getFullYear()
  const m = cursor.getMonth()
  const totalDays = new Date(y, m + 1, 0).getDate()
  const todayRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    todayRef.current?.scrollIntoView({ block: "center" })
  }, [cursor])

  const rows = useMemo(() => {
    const today = new Date()
    return Array.from({ length: totalDays }, (_, idx) => {
      const day = idx + 1
      const dt = new Date(y, m, day)
      const dtStr = toLocalDateStr(dt)
      const dayNotes =
        tabMode !== "tasks"
          ? notes
              .filter((n) => sameDay(new Date(n.createdAt), dt))
              .sort((a, b) => a.createdAt - b.createdAt)
          : []
      const dayTasks =
        tabMode !== "notes"
          ? tasks
              .filter((t) => t.date === dtStr)
              .sort((a, b) => a.createdAt - b.createdAt)
          : []
      const count = dayNotes.length + dayTasks.length
      const preview = getPreviewText(dayNotes, dayTasks, tabMode, unlocked)
      return { day, dt, count, preview, isToday: sameDay(dt, today) }
    })
  }, [y, m, totalDays, notes, tasks, tabMode, unlocked])

  const visibleRows = activeOnly ? rows.filter((r) => r.count > 0) : rows
  const totalCount = rows.reduce((sum, r) => sum + r.count, 0)

  return (
    <div>
      <TitleRow
        title={`${MONTHS_FULL[m] ?? ""} ${y}`}
        count={totalCount}
        tabMode={tabMode}
        onResetFilter={onResetFilter}
        right={
          <button
            type="button"
            onClick={onToggleActiveOnly}
            className="inline-flex min-h-[44px] items-center font-mono text-[11px] text-fg-subtle transition-colors duration-[120ms] ease-zen hover:text-fg sm:min-h-[32px]"
          >
            {activeOnly ? "All days" : "Active only"}
          </button>
        }
      />

      {visibleRows.length === 0 ? (
        <p className="py-8 text-[14px] text-fg-subtle">Quiet month.</p>
      ) : (
        <div className="divide-y divide-border-subtle">
          {visibleRows.map((row) => {
            const active = row.count > 0
            return (
              <button
                key={row.day}
                type="button"
                ref={row.isToday ? todayRef : undefined}
                onClick={() => onDrill(row.dt)}
                className={`grid w-full scroll-mt-24 grid-cols-[68px_minmax(0,1fr)_auto] items-baseline gap-3 rounded-[6px] px-2 text-left transition-colors duration-[120ms] ease-zen hover:bg-card sm:grid-cols-[76px_minmax(0,1fr)_auto] ${
                  active
                    ? "min-h-[44px] py-2.5 sm:min-h-[40px]"
                    : "min-h-[44px] py-2.5 sm:min-h-[28px] sm:py-1"
                }`}
              >
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    row.isToday
                      ? "font-medium text-signal"
                      : active
                        ? "text-fg-muted"
                        : "text-fg-ghost"
                  }`}
                >
                  {String(row.day).padStart(2, "0")}{" "}
                  {DOW_SHORT[row.dt.getDay()] ?? ""}
                </span>
                <span
                  className={`truncate text-[14px] ${
                    row.preview.locked ? "text-fg-subtle" : "text-fg-muted"
                  }`}
                >
                  {row.preview.text}
                </span>
                <span className="font-mono text-[11px] text-fg-subtle tabular-nums">
                  {active ? row.count : ""}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function YearView({
  cursor,
  notes,
  tasks,
  tabMode,
  onResetFilter,
  onDrill,
  unlocked,
}: {
  cursor: Date
  notes: Note[]
  tasks: Task[]
  tabMode: TabMode
  onResetFilter: () => void
  onDrill: (d: Date) => void
  unlocked: boolean
}) {
  const yr = cursor.getFullYear()
  const now = new Date()
  const currentMonth = now.getFullYear() === yr ? now.getMonth() : -1
  const nowRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    nowRef.current?.scrollIntoView({ block: "center" })
  }, [cursor])

  const rows = useMemo(() => {
    return MONTHS.map((shortName, i) => {
      const monthPrefix = `${String(yr).padStart(4, "0")}-${String(i + 1).padStart(2, "0")}-`
      const monthNotes =
        tabMode !== "tasks"
          ? notes
              .filter((n) => {
                const d = new Date(n.createdAt)
                return d.getFullYear() === yr && d.getMonth() === i
              })
              .sort((a, b) => a.createdAt - b.createdAt)
          : []
      const monthTasks =
        tabMode !== "notes"
          ? tasks
              .filter((t) => t.date.startsWith(monthPrefix))
              .sort((a, b) => a.createdAt - b.createdAt)
          : []
      const count = monthNotes.length + monthTasks.length
      const preview = getPreviewText(monthNotes, monthTasks, tabMode, unlocked)
      return {
        i,
        shortName,
        fullName: MONTHS_FULL[i] ?? shortName,
        count,
        preview,
        isCurrent: i === currentMonth,
      }
    })
  }, [yr, notes, tasks, tabMode, unlocked, currentMonth])

  const totalCount = rows.reduce((sum, r) => sum + r.count, 0)

  return (
    <div>
      <TitleRow
        title={String(yr)}
        count={totalCount}
        tabMode={tabMode}
        onResetFilter={onResetFilter}
      />

      <div className="divide-y divide-border-subtle">
        {rows.map((row) => {
          const active = row.count > 0
          return (
            <button
              key={row.shortName}
              type="button"
              ref={row.isCurrent ? nowRef : undefined}
              onClick={() => onDrill(new Date(yr, row.i, 1))}
              className="grid min-h-[44px] w-full scroll-mt-24 grid-cols-[78px_minmax(0,1fr)_auto] items-baseline gap-3 rounded-[6px] px-2 py-2.5 text-left transition-colors duration-[120ms] ease-zen hover:bg-card sm:min-h-[40px] sm:grid-cols-[98px_minmax(0,1fr)_auto]"
            >
              <span
                className={`text-[14px] ${
                  row.isCurrent
                    ? "font-medium text-signal"
                    : active
                      ? "text-fg"
                      : "text-fg-ghost"
                }`}
              >
                <span className="sm:hidden">{row.shortName}</span>
                <span className="hidden sm:inline">{row.fullName}</span>
              </span>
              <span
                className={`truncate text-[13.5px] ${
                  row.preview.locked ? "text-fg-subtle" : "text-fg-muted"
                }`}
              >
                {row.preview.text}
              </span>
              <span className="font-mono text-[11px] text-fg-subtle tabular-nums">
                {active ? row.count : ""}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ImportantView({
  notes,
  hasPin,
  unlocked,
  onLock,
  onUnlockPin,
  onForgotPin,
  onStar,
  onOpen,
  onViewer,
  onToggleTask,
}: {
  notes: Note[]
  hasPin: boolean
  unlocked: boolean
  onLock: () => void
  onUnlockPin: (pin: string) => Promise<boolean>
  onForgotPin: () => void
  onStar: (n: Note) => void
  onOpen: (n: Note) => void
  onViewer: (list: string[], i: number) => void
  onToggleTask?: (note: Note, taskIndex: number) => void
}) {
  const [vaultPin, setVaultPin] = useState("")
  const [vaultError, setVaultError] = useState("")
  const isLocked = hasPin && !unlocked

  const handleUnlock = async () => {
    const ok = await onUnlockPin(vaultPin)
    if (ok) {
      setVaultPin("")
      setVaultError("")
    } else {
      setVaultError("Wrong PIN.")
    }
  }

  return (
    <div>
      <TitleRow
        title="Important"
        count={notes.length}
        right={
          hasPin && unlocked ? (
            <button
              type="button"
              onClick={onLock}
              aria-label="Lock vault"
              title="Lock vault"
              className="inline-flex size-[44px] items-center justify-center rounded-[6px] text-fg-subtle transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:size-[30px]"
            >
              <Lock className="size-4" />
            </button>
          ) : undefined
        }
      />

      {isLocked ? (
        <div className="flex flex-col items-center py-16 text-center">
          <Lock className="size-5 text-fg-subtle" />
          <h2 className="mt-3 text-[16px] font-medium tracking-[-0.02em] text-fg">
            PIN
          </h2>
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            aria-label="PIN"
            value={vaultPin}
            onChange={(e) => {
              setVaultPin(e.target.value)
              if (vaultError) setVaultError("")
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                void handleUnlock()
              }
            }}
            className="mt-5 w-[148px] border-0 border-b border-border bg-transparent pb-2 text-center font-mono text-[20px] tracking-[0.4em] text-fg outline-none focus:border-signal"
          />
          {vaultError && (
            <p className="mt-2 text-[12px] text-err">{vaultError}</p>
          )}
          <button
            type="button"
            onClick={() => void handleUnlock()}
            className="mt-5 inline-flex min-h-[44px] items-center rounded-[6px] bg-stone px-5 text-[13px] font-medium text-stone-fg transition-all duration-[120ms] ease-zen hover:opacity-90 active:scale-[0.98] sm:min-h-[36px]"
          >
            Unlock
          </button>
          <button
            type="button"
            onClick={onForgotPin}
            className="mt-3 inline-flex min-h-[44px] items-center text-[12px] text-fg-subtle underline underline-offset-4 hover:text-fg sm:min-h-[30px]"
          >
            Forgot PIN?
          </button>
        </div>
      ) : notes.length === 0 ? (
        <p className="py-8 text-[14px] text-fg-subtle">No starred notes.</p>
      ) : (
        <div>
          {notes.map((n) => (
            <article
              key={n._id}
              onClick={() => onOpen(n)}
              className="important-item -mx-3 cursor-pointer rounded-[8px] border-b border-border-subtle px-3 py-5 transition-colors duration-[120ms] ease-zen first:pt-2 last:border-b-0 hover:border-transparent hover:bg-card"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-fg-subtle tabular-nums">
                  {fmtDateAndTime(n.createdAt)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onStar(n)
                  }}
                  aria-label="Unstar note"
                  className="-my-2 -mr-2 flex size-[44px] items-center justify-center rounded-[6px] text-signal opacity-100 transition-colors duration-[120ms] ease-zen hover:bg-surface sm:m-0 sm:size-[28px]"
                >
                  <Star className="size-3.5" fill="currentColor" />
                </button>
              </div>
              <div className="text-[15px] leading-[1.62] text-fg">
                {n.body.trim() ? (
                  <Markdown
                    content={n.body}
                    className="space-y-1.5 text-[15px] leading-[1.62]"
                    onToggleTask={
                      onToggleTask
                        ? (taskIndex) => onToggleTask(n, taskIndex)
                        : undefined
                    }
                  />
                ) : (
                  <span className="text-[13px] text-fg-subtle">Photo</span>
                )}
              </div>
              <PhotoGrid
                urls={n.photoUrls}
                noteId={n._id}
                onViewer={onViewer}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function Viewer({
  list,
  index,
  onClose,
  onNav,
}: {
  list: string[]
  index: number
  onClose: () => void
  onNav: (i: number) => void
}) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<[number, number]>([0, 0])
  const pts = useRef(new Map<number, [number, number]>())
  const pinchD = useRef(0)
  const lastTap = useRef(0)
  const src = list[index] ?? ""

  useEffect(() => {
    setZoom(1)
    setPan([0, 0])
    pts.current.clear()
    pinchD.current = 0
  }, [index, list])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (list.length <= 1) return
      if (e.key === "ArrowRight") onNav((index + 1) % list.length)
      if (e.key === "ArrowLeft") onNav((index - 1 + list.length) % list.length)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, list.length, onNav])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      className="fixed inset-0 z-50 flex touch-none flex-col bg-bg-well p-4 sm:p-10"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close viewer"
        className="absolute top-3 right-3 z-10 flex size-[44px] items-center justify-center rounded-full border border-border bg-card text-fg transition-colors duration-[120ms] ease-zen hover:bg-surface sm:top-4 sm:right-4 sm:size-[36px]"
      >
        <X className="size-4" />
      </button>

      {list.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onNav((index - 1 + list.length) % list.length)
            }}
            aria-label="Previous photo"
            className="absolute top-1/2 left-3 z-10 flex size-[44px] -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-fg transition-colors duration-[120ms] ease-zen hover:bg-surface sm:left-4 sm:size-[40px]"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onNav((index + 1) % list.length)
            }}
            aria-label="Next photo"
            className="absolute top-1/2 right-3 z-10 flex size-[44px] -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-fg transition-colors duration-[120ms] ease-zen hover:bg-surface sm:right-4 sm:size-[40px]"
          >
            <ChevronRight className="size-5" />
          </button>
        </>
      )}

      <div
        className="flex min-h-0 flex-1 items-center justify-center"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          draggable={false}
          className="max-h-[82vh] max-w-[84vw] rounded-[8px] object-contain select-none"
          style={{
            transform: `translate(${pan[0]}px,${pan[1]}px) scale(${zoom})`,
          }}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={() => {
            setZoom((z) => (z > 1 ? 1 : 2.5))
            setPan([0, 0])
          }}
          onWheel={(e) => {
            setZoom((z) =>
              Math.min(4, Math.max(1, z + (e.deltaY < 0 ? 0.25 : -0.25)))
            )
          }}
          onTouchEnd={() => {
            const t = Date.now()
            if (t - lastTap.current < 300) {
              setZoom((z) => (z > 1 ? 1 : 2.5))
              setPan([0, 0])
            }
            lastTap.current = t
          }}
          onPointerDown={(e) => {
            ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
            pts.current.set(e.pointerId, [e.clientX, e.clientY])
            if (pts.current.size === 2) {
              const p = Array.from(pts.current.values())
              const a = p[0]!
              const b = p[1]!
              pinchD.current = Math.hypot(a[0] - b[0], a[1] - b[1])
            }
          }}
          onPointerMove={(e) => {
            if (!pts.current.has(e.pointerId)) return
            const prev = pts.current.get(e.pointerId)!
            pts.current.set(e.pointerId, [e.clientX, e.clientY])
            if (pts.current.size === 2) {
              const p = Array.from(pts.current.values())
              const a = p[0]!
              const b = p[1]!
              const d = Math.hypot(a[0] - b[0], a[1] - b[1])
              if (pinchD.current) {
                setZoom((z) =>
                  Math.min(4, Math.max(1, (z * d) / pinchD.current))
                )
              }
              pinchD.current = d
            } else if (zoom > 1) {
              setPan(([x, y]) => [
                x + e.clientX - prev[0],
                y + e.clientY - prev[1],
              ])
            }
          }}
          onPointerUp={(e) => {
            pts.current.delete(e.pointerId)
            if (pts.current.size < 2) pinchD.current = 0
          }}
          onPointerCancel={(e) => {
            pts.current.delete(e.pointerId)
            if (pts.current.size < 2) pinchD.current = 0
          }}
        />
      </div>

      {list.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 font-mono text-[12px] text-fg-subtle tabular-nums">
          {index + 1} / {list.length}
        </div>
      )}
    </div>
  )
}

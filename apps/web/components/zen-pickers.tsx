"use client"

import { useMemo, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

const MONTHS_SHORT = [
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

const MONTHS_LONG = [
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
const CAL_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

const TIME_SLOTS: string[] = []
for (let h = 6; h <= 22; h++) {
  const hh = String(h).padStart(2, "0")
  TIME_SLOTS.push(`${hh}:00`)
  TIME_SLOTS.push(`${hh}:30`)
}

function toDateStr(d: Date): string {
  const y = String(d.getFullYear()).padStart(4, "0")
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export function formatPickerDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "Pick date"
  const d = parseDateStr(dateStr)
  return `${DOW_SHORT[d.getDay()] ?? ""}, ${MONTHS_SHORT[d.getMonth()] ?? ""} ${d.getDate()}`
}

export function ZenDatePanel({
  value,
  onSelect,
}: {
  value: string
  onSelect: (nextDate: string) => void
}) {
  const todayStr = toDateStr(new Date())
  const initial = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? parseDateStr(value)
    : new Date()
  const [viewYear, setViewYear] = useState(initial.getFullYear())
  const [viewMonth, setViewMonth] = useState(initial.getMonth())

  const cells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth, 1).getDay()
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate()
    const out: Array<number | null> = []
    for (let i = 0; i < firstDow; i++) out.push(null)
    for (let day = 1; day <= totalDays; day++) out.push(day)
    return out
  }, [viewYear, viewMonth])

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  return (
    <div className="mt-2.5 rounded-[8px] bg-bg-well p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
          className="inline-flex size-[44px] items-center justify-center rounded-[6px] text-fg-muted transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:size-[28px]"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="text-[12px] font-medium text-fg">
          {MONTHS_LONG[viewMonth]} {viewYear}
        </span>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Next month"
          className="inline-flex size-[44px] items-center justify-center rounded-[6px] text-fg-muted transition-colors duration-[120ms] ease-zen hover:bg-surface hover:text-fg sm:size-[28px]"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {CAL_HEADERS.map((label) => (
          <span
            key={label}
            className="pb-1 font-mono text-[11px] text-fg-subtle"
          >
            {label}
          </span>
        ))}
        {cells.map((day, idx) => {
          if (day === null) {
            return <span key={`empty-${idx}`} />
          }
          const cellDate = `${String(viewYear).padStart(4, "0")}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
          const selected = cellDate === value
          const isToday = cellDate === todayStr
          return (
            <button
              key={cellDate}
              type="button"
              onClick={() => onSelect(cellDate)}
              className={`inline-flex min-h-[40px] items-center justify-center rounded-[6px] font-mono text-[12px] tabular-nums transition-colors duration-[120ms] ease-zen sm:min-h-[32px] ${
                selected
                  ? "bg-pigment font-medium text-pigment-fg"
                  : isToday
                    ? "font-medium text-signal hover:bg-surface"
                    : "text-fg hover:bg-surface"
              }`}
            >
              {day}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function ZenTimePanel({
  value,
  onSelect,
}: {
  value: string
  onSelect: (nextTime: string) => void
}) {
  return (
    <div className="mt-2.5 max-h-[200px] overflow-y-auto rounded-[8px] bg-bg-well p-2">
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => onSelect("")}
          className={`inline-flex min-h-[44px] items-center justify-center rounded-[6px] font-mono text-[12px] transition-colors duration-[120ms] ease-zen sm:min-h-[32px] ${
            value === ""
              ? "bg-pigment font-medium text-pigment-fg"
              : "text-fg-muted hover:bg-surface hover:text-fg"
          }`}
        >
          Anytime
        </button>
        {TIME_SLOTS.map((slot) => {
          const selected = value === slot
          return (
            <button
              key={slot}
              type="button"
              onClick={() => onSelect(slot)}
              className={`inline-flex min-h-[44px] items-center justify-center rounded-[6px] font-mono text-[12px] tabular-nums transition-colors duration-[120ms] ease-zen sm:min-h-[32px] ${
                selected
                  ? "bg-pigment font-medium text-pigment-fg"
                  : "text-fg-muted hover:bg-surface hover:text-fg"
              }`}
            >
              {slot}
            </button>
          )
        })}
      </div>
    </div>
  )
}

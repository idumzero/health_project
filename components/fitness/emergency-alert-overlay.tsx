"use client"

import { AlertTriangle, Check, Dumbbell, MapPin, PersonStanding, Phone, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type IncidentKind = "pinned" | "fall" | "manual"

export type Incident = {
  kind: IncidentKind
  title: string
  detail: string
  confidence: number
}

const ICONS = {
  pinned: Dumbbell,
  fall: PersonStanding,
  manual: Phone,
} as const

const CONTACTS = [
  { name: "보호자 · 김민수", role: "가족" },
  { name: "119 응급의료", role: "구조 요청" },
  { name: "트레이너 · 이정우", role: "현장 담당" },
]

type Props = {
  incident: Incident
  remainingMs: number
  totalMs: number
  sent: boolean
  onCancel: () => void
  onDismiss: () => void
}

const RADIUS = 42
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function EmergencyAlertOverlay({ incident, remainingMs, totalMs, sent, onCancel, onDismiss }: Props) {
  const Icon = ICONS[incident.kind]
  const seconds = Math.ceil(remainingMs / 1000)
  const ratio = Math.max(0, Math.min(1, remainingMs / totalMs))

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sos-title"
      className={cn(
        "absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 px-6 backdrop-blur-md",
        sent ? "bg-background/95" : "bg-destructive/20",
      )}
    >
      {/* Pulsing alert frame while the countdown runs */}
      {!sent && (
        <span
          className="pointer-events-none absolute inset-0 animate-pulse ring-4 ring-inset ring-destructive/70"
          aria-hidden="true"
        />
      )}

      {/* AI detection headline */}
      <div className="flex flex-col items-center gap-2 text-center">
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider",
            sent ? "bg-accent-good/15 text-accent-good" : "bg-destructive/25 text-destructive",
          )}
        >
          <AlertTriangle className="size-3.5" aria-hidden="true" />
          AI 위급 상황 감지
        </span>
        <h2 id="sos-title" className="flex items-center gap-2 text-xl font-bold text-balance text-foreground">
          <Icon className="size-6 text-destructive" aria-hidden="true" />
          {incident.title}
        </h2>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{incident.detail}</p>
        <p className="font-mono text-[11px] text-muted-foreground">신뢰도 {incident.confidence}%</p>
      </div>

      {/* Countdown ring / sent confirmation */}
      <div className="relative flex size-28 items-center justify-center">
        <svg className="absolute size-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="6" className="stroke-border" />
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - (sent ? 1 : ratio))}
            className={sent ? "stroke-accent-good" : "stroke-destructive"}
          />
        </svg>
        {sent ? (
          <Check className="size-10 text-accent-good" aria-hidden="true" />
        ) : (
          <div className="flex flex-col items-center">
            <span className="font-mono text-3xl font-bold tabular-nums text-destructive">{seconds}</span>
            <span className="text-[10px] text-muted-foreground">초 후 전송</span>
          </div>
        )}
      </div>

      {/* Contacts being notified */}
      <ul className="flex w-full flex-col gap-1.5" aria-label="알림 대상">
        {CONTACTS.map(({ name, role }) => (
          <li
            key={name}
            className="flex items-center justify-between rounded-lg bg-card/80 px-3 py-2 text-xs ring-1 ring-border"
          >
            <span className="font-medium text-foreground">{name}</span>
            <span className={cn("flex items-center gap-1", sent ? "text-accent-good" : "text-muted-foreground")}>
              {sent ? <Check className="size-3.5" aria-hidden="true" /> : null}
              {sent ? "전송 완료" : role}
            </span>
          </li>
        ))}
      </ul>

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <MapPin className="size-3.5" aria-hidden="true" />
        위치: 서울 강남구 · 피트니스존 B2
      </p>

      {/* Primary action — cancel the pending alert, or close after dispatch */}
      {sent ? (
        <button
          type="button"
          onClick={onDismiss}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-secondary py-4 text-base font-bold text-secondary-foreground ring-1 ring-border transition-colors hover:bg-accent"
        >
          확인
        </button>
      ) : (
        <button
          type="button"
          onClick={onCancel}
          aria-label="긴급 알림 취소하기"
          className="relative flex w-full touch-none items-center justify-center gap-2.5 overflow-hidden rounded-2xl bg-destructive py-4 text-base font-bold tracking-wide text-background ring-1 ring-destructive transition-transform active:scale-[0.98]"
        >
          <span
            className="absolute inset-y-0 left-0 bg-background/20 transition-[width] duration-100 ease-linear"
            style={{ width: `${(1 - ratio) * 100}%` }}
            aria-hidden="true"
          />
          <X className="relative size-5" aria-hidden="true" />
          <span className="relative">취소하기 · 괜찮습니다</span>
        </button>
      )}

      <p className="text-center text-[11px] text-muted-foreground" role="status">
        {sent
          ? "보호자와 119에 위치·상태 정보가 전달되었습니다"
          : "취소하지 않으면 긴급 연락처로 자동 전송됩니다"}
      </p>
    </div>
  )
}

"use client"

import { useEffect, useRef, useState } from "react"
import { Camera, Dumbbell, LineChart, Phone, PersonStanding, ShieldCheck } from "lucide-react"
import type { IncidentKind } from "@/components/fitness/emergency-alert-overlay"
import { cn } from "@/lib/utils"

const HOLD_MS = 1200

type Props = {
  phase: "monitoring" | "counting" | "sent"
  onTrigger: (kind: IncidentKind) => void
}

export function SosBar({ phase, onTrigger }: Props) {
  const [progress, setProgress] = useState(0)
  const rafRef = useRef<number | null>(null)
  const startRef = useRef<number | null>(null)

  const stopHold = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    startRef.current = null
    setProgress(0)
  }

  const startHold = () => {
    if (phase !== "monitoring") return
    startRef.current = performance.now()
    const tick = (now: number) => {
      if (startRef.current == null) return
      const pct = Math.min(1, (now - startRef.current) / HOLD_MS)
      setProgress(pct)
      if (pct >= 1) {
        stopHold()
        onTrigger("manual")
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => stopHold(), [])

  return (
    <footer className="relative z-10 px-4 pb-5 pt-3">
      {/* AI guardian status — detection runs automatically */}
      <div className="mb-3 flex items-center justify-between rounded-xl bg-card/70 px-3 py-2 ring-1 ring-border">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-accent-good">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          AI 위급 감지 작동 중 · 벤치 압착 / 낙상
        </span>
        <button
          type="button"
          onClick={() => onTrigger("fall")}
          disabled={phase !== "monitoring"}
          className="flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-[10px] font-medium text-secondary-foreground transition-colors hover:bg-accent disabled:opacity-40"
        >
          <PersonStanding className="size-3" aria-hidden="true" />
          감지 테스트
        </button>
      </div>

      {/* Quick actions */}
      <nav className="mb-3 flex items-center justify-around" aria-label="빠른 메뉴">
        {[
          { icon: LineChart, label: "리포트" },
          { icon: Camera, label: "스캔", active: true },
          { icon: Dumbbell, label: "운동" },
        ].map(({ icon: Icon, label, active }) => (
          <button
            key={label}
            type="button"
            className={cn(
              "flex flex-col items-center gap-1 rounded-lg px-4 py-1 text-[11px] font-medium transition-colors",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>

      {/* Manual SOS — hold to start the same 10s cancellable countdown */}
      <button
        type="button"
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        disabled={phase !== "monitoring"}
        aria-label="비상 SOS — 길게 눌러 도움 요청"
        className="relative flex w-full touch-none select-none items-center justify-center gap-2.5 overflow-hidden rounded-2xl bg-destructive/15 py-4 text-base font-bold tracking-wide text-destructive ring-1 ring-destructive/50 transition-colors disabled:opacity-40"
      >
        <span
          className="absolute inset-y-0 left-0 bg-destructive/30"
          style={{ width: `${progress * 100}%` }}
          aria-hidden="true"
        />
        <Phone className="relative size-5" aria-hidden="true" />
        <span className="relative">비상 SOS · 길게 누르기</span>
      </button>

      <p className="mt-2 text-center text-[11px] text-muted-foreground">
        위급 상황이 감지되면 10초 카운트다운 후 자동으로 알림이 전송됩니다
      </p>
    </footer>
  )
}

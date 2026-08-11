"use client"

import { Activity, Bell, Bone, Droplets, Gauge, Target } from "lucide-react"
import { cn } from "@/lib/utils"

export type AppStage = 1 | 2 | 3

const STAGE_META: Record<AppStage, { label: string; sub: string }> = {
  1: { label: "1단계 · 전신 스켈레톤 진단", sub: "관절 포인트 실시간 추적 중" },
  2: { label: "2단계 · 인바디 연동", sub: "골격근·체지방 데이터 동기화" },
  3: { label: "3단계 · 목표 산출", sub: "개인 ROM 기준 맞춤 목표 생성" },
}

const INBODY = {
  skeletalMuscleKg: 32.4,
  bodyFatPct: 18.2,
  synced: true,
}

const ROM_BASELINES = [
  { joint: "경추", min: 0, max: 35, safe: 22, unit: "°" },
  { joint: "어깨", min: 0, max: 160, safe: 145, unit: "°" },
  { joint: "고관절", min: 0, max: 120, safe: 105, unit: "°" },
]

interface PostureStatusBarProps {
  stage?: AppStage
  neckAngle?: number
  alerting?: boolean
}

export function PostureStatusBar({
  stage = 1,
  neckAngle = 18,
  alerting = false,
}: PostureStatusBarProps) {
  const stageMeta = STAGE_META[stage]

  return (
    <header className="relative z-10 px-4 pt-4 pb-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Activity className="size-4" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight text-foreground">PostureAI</p>
            <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
              Live Scan
            </p>
          </div>
        </div>
        <button
          type="button"
          className="relative flex size-8 items-center justify-center rounded-xl bg-card text-muted-foreground ring-1 ring-border transition-colors hover:text-foreground"
          aria-label="알림 보기"
        >
          <Bell className="size-4" aria-hidden="true" />
          <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-destructive" />
        </button>
      </div>

      {/* 3-stage progress */}
      <div className="mt-3 flex items-center gap-1.5" role="list" aria-label="진단 단계">
        {([1, 2, 3] as AppStage[]).map((s) => (
          <div key={s} className="flex flex-1 flex-col gap-1" role="listitem">
            <div
              className={cn(
                "h-1 rounded-full transition-colors",
                s <= stage ? "bg-primary" : "bg-border",
                alerting && s === stage && "bg-destructive",
              )}
            />
            <span
              className={cn(
                "text-[9px] font-medium",
                s === stage ? "text-primary" : "text-muted-foreground/60",
              )}
            >
              {s}단계
            </span>
          </div>
        ))}
      </div>

      <p className="mt-1.5 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">{stageMeta.label}</span>
        <span className="mx-1.5 text-border">·</span>
        {alerting ? "위급 상황 분석 중" : stageMeta.sub}
      </p>

      {/* InBody sync profile */}
      <div
        className="mt-2.5 flex items-stretch gap-2 rounded-2xl bg-card/80 p-2.5 ring-1 ring-border backdrop-blur"
        role="status"
        aria-label="인바디 연동 프로필"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-background/50 px-2.5 py-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Bone className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-[10px] text-muted-foreground">골격근량</p>
            <p className="font-mono text-sm font-bold tabular-nums text-foreground">
              {INBODY.skeletalMuscleKg}
              <span className="ml-0.5 text-[10px] font-medium text-muted-foreground">kg</span>
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-background/50 px-2.5 py-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-warn/15 text-accent-warn">
            <Droplets className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-[10px] text-muted-foreground">체지방률</p>
            <p className="font-mono text-sm font-bold tabular-nums text-foreground">
              {INBODY.bodyFatPct}
              <span className="ml-0.5 text-[10px] font-medium text-muted-foreground">%</span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center justify-center gap-0.5 px-1">
          <span
            className={cn(
              "size-1.5 rounded-full",
              INBODY.synced ? "animate-pulse bg-accent-good" : "bg-muted-foreground",
            )}
          />
          <span className="text-[9px] font-medium text-accent-good">연동</span>
        </div>
      </div>

      {/* Personalized ROM safety baseline panel */}
      <div
        className="mt-2 rounded-2xl bg-card/80 p-3 ring-1 ring-primary/25 backdrop-blur"
        aria-label="개인별 안전 가동범위 ROM 기준선"
      >
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Gauge className="size-3.5 text-primary" aria-hidden="true" />
            <p className="text-[11px] font-semibold text-foreground">개인별 안전 가동범위 (ROM)</p>
          </div>
          <span className="flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-[9px] font-medium text-primary">
            <Target className="size-2.5" aria-hidden="true" />
            맞춤 기준선
          </span>
        </div>

        <ul className="flex flex-col gap-2">
          {ROM_BASELINES.map((rom) => {
            const safePct = ((rom.safe - rom.min) / (rom.max - rom.min)) * 100
            const currentPct =
              rom.joint === "경추"
                ? Math.min(100, ((neckAngle - rom.min) / (rom.max - rom.min)) * 100)
                : null
            const overSafe = currentPct != null && currentPct > safePct

            return (
              <li key={rom.joint} className="flex items-center gap-2.5">
                <span className="w-8 shrink-0 text-[10px] font-medium text-muted-foreground">
                  {rom.joint}
                </span>
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-background/80">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-primary/35"
                    style={{ width: `${safePct}%` }}
                  />
                  <span
                    className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
                    style={{ left: `${safePct}%` }}
                    title={`안전 한계 ${rom.safe}${rom.unit}`}
                  />
                  {currentPct != null && (
                    <span
                      className={cn(
                        "absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card",
                        overSafe ? "bg-accent-warn" : "bg-accent-good",
                      )}
                      style={{ left: `${currentPct}%` }}
                      title={`현재 ${neckAngle}${rom.unit}`}
                    />
                  )}
                </div>
                <span className="w-10 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                  ≤{rom.safe}{rom.unit}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </header>
  )
}

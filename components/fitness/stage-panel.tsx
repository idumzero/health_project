"use client"

import { Bone, Scan, Target } from "lucide-react"
import type { AppStage } from "@/components/fitness/posture-status-bar"
import { cn } from "@/lib/utils"

const STAGES: {
  id: AppStage
  icon: typeof Scan
  title: string
  detail: string
}[] = [
  {
    id: 1,
    icon: Scan,
    title: "전신 스켈레톤",
    detail: "관절 33포인트 진단",
  },
  {
    id: 2,
    icon: Bone,
    title: "인바디 연동",
    detail: "골격근·체지방 동기화",
  },
  {
    id: 3,
    icon: Target,
    title: "목표 산출",
    detail: "ROM 맞춤 루틴 생성",
  },
]

type Props = {
  stage: AppStage
  onStageChange: (stage: AppStage) => void
  disabled?: boolean
}

export function StagePanel({ stage, onStageChange, disabled }: Props) {
  return (
    <div className="px-4 pb-2">
      <div className="flex gap-1.5 rounded-2xl bg-card/70 p-1.5 ring-1 ring-border" role="tablist" aria-label="진단 단계 선택">
        {STAGES.map(({ id, icon: Icon, title, detail }) => {
          const active = stage === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={disabled}
              onClick={() => onStageChange(id)}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1.5 py-2 transition-colors disabled:opacity-40",
                active
                  ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                  : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              <span className="truncate text-[10px] font-semibold">{title}</span>
              <span className="hidden truncate text-[8px] opacity-70 sm:block">{detail}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

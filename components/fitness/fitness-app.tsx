"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { CameraScanner } from "@/components/fitness/camera-scanner"
import { EmergencyAlertOverlay, type Incident, type IncidentKind } from "@/components/fitness/emergency-alert-overlay"
import { PhoneFrame } from "@/components/fitness/phone-frame"
import { PostureStatusBar, type AppStage } from "@/components/fitness/posture-status-bar"
import { SosBar } from "@/components/fitness/sos-bar"
import { StagePanel } from "@/components/fitness/stage-panel"

const COUNTDOWN_MS = 10_000
const TICK_MS = 100
const AI_DETECT_DELAY_MS = 9_000
const STAGE_AUTO_ADVANCE_MS = 6_000
const NECK_ANGLE = 18

const INCIDENTS: Record<IncidentKind, Incident> = {
  pinned: {
    kind: "pinned",
    title: "벤치 압착 의심",
    detail: "바벨이 가슴 위에서 6초 이상 정지했고 팔 움직임이 감지되지 않습니다.",
    confidence: 94,
  },
  fall: {
    kind: "fall",
    title: "낙상 감지",
    detail: "급격한 자세 붕괴 후 12초간 움직임이 없습니다.",
    confidence: 91,
  },
  manual: {
    kind: "manual",
    title: "수동 SOS 요청",
    detail: "사용자가 직접 긴급 도움을 요청했습니다.",
    confidence: 100,
  },
}

type Phase = "monitoring" | "counting" | "sent"

export function FitnessApp() {
  const [phase, setPhase] = useState<Phase>("monitoring")
  const [incident, setIncident] = useState<Incident | null>(null)
  const [remainingMs, setRemainingMs] = useState(COUNTDOWN_MS)
  const [stage, setStage] = useState<AppStage>(1)
  const autoDetectedRef = useRef(false)
  const stageManualRef = useRef(false)

  const trigger = useCallback((kind: IncidentKind) => {
    setIncident(INCIDENTS[kind])
    setRemainingMs(COUNTDOWN_MS)
    setPhase("counting")
  }, [])

  const cancel = useCallback(() => {
    setPhase("monitoring")
    setIncident(null)
    setRemainingMs(COUNTDOWN_MS)
  }, [])

  const handleStageChange = useCallback((next: AppStage) => {
    stageManualRef.current = true
    setStage(next)
  }, [])

  // Demo: auto-walk through the 3 diagnosis stages unless user picks one
  useEffect(() => {
    if (phase !== "monitoring" || stageManualRef.current) return
    if (stage >= 3) return
    const id = window.setTimeout(() => {
      setStage((s) => (s < 3 ? ((s + 1) as AppStage) : s))
    }, STAGE_AUTO_ADVANCE_MS)
    return () => window.clearTimeout(id)
  }, [stage, phase])

  // AI keeps watching the feed and raises an alert on its own
  useEffect(() => {
    if (autoDetectedRef.current) return
    const id = window.setTimeout(() => {
      autoDetectedRef.current = true
      trigger("pinned")
    }, AI_DETECT_DELAY_MS)
    return () => window.clearTimeout(id)
  }, [trigger])

  // 10s grace period before dispatch — cancellable at any moment
  useEffect(() => {
    if (phase !== "counting") return
    const id = window.setInterval(() => {
      setRemainingMs((prev) => {
        const next = prev - TICK_MS
        if (next <= 0) {
          setPhase("sent")
          return 0
        }
        return next
      })
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [phase])

  const alerting = phase === "counting"

  return (
    <PhoneFrame>
      <PostureStatusBar
        stage={stage}
        neckAngle={NECK_ANGLE}
        alerting={alerting}
      />
      <StagePanel
        stage={stage}
        onStageChange={handleStageChange}
        disabled={alerting}
      />
      <CameraScanner alerting={alerting} stage={stage} />
      <SosBar phase={phase} onTrigger={trigger} />

      {incident && (
        <EmergencyAlertOverlay
          incident={incident}
          remainingMs={remainingMs}
          totalMs={COUNTDOWN_MS}
          sent={phase === "sent"}
          onCancel={cancel}
          onDismiss={cancel}
        />
      )}
    </PhoneFrame>
  )
}

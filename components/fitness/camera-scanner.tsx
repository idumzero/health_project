"use client"

import { useEffect, useRef, useState } from "react"
import { Maximize2, RefreshCw, ZoomIn } from "lucide-react"
import type { AppStage } from "@/components/fitness/posture-status-bar"
import { cn } from "@/lib/utils"

const NECK_ANGLE = 18

const STAGE_CAPTION: Record<AppStage, string> = {
  1: "전신 스켈레톤 정렬 — 어깨·목 관절을 화면에 맞춰 주세요",
  2: "인바디 프로필과 골격 데이터를 매칭하는 중…",
  3: "안전 ROM 기준으로 개인 목표를 산출합니다",
}

type Joint = { id: string; x: number; y: number; label?: string }

/** Normalized body-joint layout (0–100) for overlay skeleton */
const JOINTS: Joint[] = [
  { id: "head", x: 52, y: 12 },
  { id: "neck", x: 50, y: 22, label: "목" },
  { id: "lShoulder", x: 36, y: 28, label: "어깨" },
  { id: "rShoulder", x: 64, y: 28 },
  { id: "lElbow", x: 28, y: 42 },
  { id: "rElbow", x: 72, y: 42 },
  { id: "lWrist", x: 24, y: 54 },
  { id: "rWrist", x: 76, y: 54 },
  { id: "hip", x: 50, y: 48 },
  { id: "lHip", x: 42, y: 48 },
  { id: "rHip", x: 58, y: 48 },
  { id: "lKnee", x: 40, y: 68 },
  { id: "rKnee", x: 60, y: 68 },
  { id: "lAnkle", x: 38, y: 88 },
  { id: "rAnkle", x: 62, y: 88 },
]

const BONES: [string, string][] = [
  ["head", "neck"],
  ["neck", "lShoulder"],
  ["neck", "rShoulder"],
  ["lShoulder", "lElbow"],
  ["lElbow", "lWrist"],
  ["rShoulder", "rElbow"],
  ["rElbow", "rWrist"],
  ["lShoulder", "hip"],
  ["rShoulder", "hip"],
  ["hip", "lHip"],
  ["hip", "rHip"],
  ["lHip", "lKnee"],
  ["lKnee", "lAnkle"],
  ["rHip", "rKnee"],
  ["rKnee", "rAnkle"],
]

function jointMap() {
  return Object.fromEntries(JOINTS.map((j) => [j.id, j])) as Record<string, Joint>
}

export function CameraScanner({
  alerting = false,
  stage = 1,
}: {
  alerting?: boolean
  stage?: AppStage
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraError, setCameraError] = useState(false)
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user")
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    let cancelled = false

    async function startCamera() {
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop())
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
          setCameraReady(true)
          setCameraError(false)
        }
      } catch {
        if (!cancelled) {
          setCameraError(true)
          setCameraReady(false)
        }
      }
    }

    void startCamera()

    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [facingMode])

  const joints = jointMap()
  const neck = joints.neck
  const lShoulder = joints.lShoulder

  return (
    <section
      className={cn("relative flex-1 overflow-hidden", alerting && "ring-2 ring-inset ring-destructive/60")}
      aria-label="카메라 자세 스캐너"
    >
      {/* Live camera feed (web equivalent of expo-camera) */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={cn(
          "absolute inset-0 h-full w-full object-cover",
          facingMode === "user" && "scale-x-[-1]",
          !cameraReady && "opacity-0",
        )}
      />

      {/* Fallback backdrop when camera unavailable */}
      {(!cameraReady || cameraError) && (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,oklch(0.28_0.03_235),oklch(0.15_0.02_240)_70%)]" />
          <div
            className="absolute inset-0 opacity-[0.15]"
            style={{
              backgroundImage:
                "linear-gradient(oklch(0.78 0.14 190 / 0.4) 1px, transparent 1px), linear-gradient(90deg, oklch(0.78 0.14 190 / 0.4) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
            aria-hidden="true"
          />
        </>
      )}

      {/* Dim overlay so skeleton reads clearly on live video */}
      <div className="pointer-events-none absolute inset-0 bg-background/25" aria-hidden="true" />

      {/* Corner framing brackets */}
      <div className="pointer-events-none absolute inset-6">
        <span className="absolute left-0 top-0 size-8 rounded-tl-xl border-l-2 border-t-2 border-primary/70" />
        <span className="absolute right-0 top-0 size-8 rounded-tr-xl border-r-2 border-t-2 border-primary/70" />
        <span className="absolute bottom-0 left-0 size-8 rounded-bl-xl border-b-2 border-l-2 border-primary/70" />
        <span className="absolute bottom-0 right-0 size-8 rounded-br-xl border-b-2 border-r-2 border-primary/70" />
      </div>

      {/* Full-body skeleton overlay (fixed guide coords — matches HTML overlays) */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {BONES.map(([a, b]) => {
          const from = joints[a]
          const to = joints[b]
          const isNeckBone = (a === "neck" && b === "lShoulder") || (a === "head" && b === "neck")
          return (
            <line
              key={`${a}-${b}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={isNeckBone ? "oklch(0.8 0.15 75 / 0.85)" : "oklch(0.78 0.14 190 / 0.7)"}
              strokeWidth={isNeckBone ? 0.55 : 0.4}
              strokeLinecap="round"
            />
          )
        })}
        {JOINTS.map((j) => {
          const highlight = j.id === "neck" || j.id === "lShoulder" || j.id === "rShoulder"
          return (
            <g key={j.id}>
              <circle
                cx={j.x}
                cy={j.y}
                r={highlight ? 1.6 : 1.1}
                fill={highlight ? "oklch(0.8 0.15 75 / 0.35)" : "oklch(0.78 0.14 190 / 0.25)"}
                stroke={highlight ? "oklch(0.8 0.15 75)" : "oklch(0.78 0.14 190)"}
                strokeWidth={0.35}
              />
              <circle
                cx={j.x}
                cy={j.y}
                r={0.45}
                fill={highlight ? "oklch(0.8 0.15 75)" : "oklch(0.78 0.14 190)"}
              />
            </g>
          )
        })}
      </svg>

      {/* Turtle-neck angle overlay box anchored to neck / shoulder */}
      <div
        className="pointer-events-none absolute z-10"
        style={{
          left: `${(neck.x + lShoulder.x) / 2}%`,
          top: `${Math.min(neck.y, lShoulder.y) - 4}%`,
          transform: "translate(-50%, -100%)",
        }}
      >
        <div className="relative animate-[overlayPulse_2.4s_ease-in-out_infinite] rounded-xl bg-accent-warn/90 px-3 py-2 shadow-lg ring-1 ring-accent-warn/50 backdrop-blur-sm will-change-transform">
          <p className="whitespace-nowrap text-center text-[11px] font-bold tracking-tight text-[oklch(0.18_0.03_80)]">
            거북목 각도 {NECK_ANGLE}° 측정됨
          </p>
          <p className="mt-0.5 text-center text-[9px] font-medium text-[oklch(0.28_0.04_80)]">
            목 ↔ 어깨 관절 기준
          </p>
          <span
            className="absolute left-1/2 top-full -translate-x-1/2 border-x-[6px] border-t-[6px] border-x-transparent border-t-accent-warn/90"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Angle callout near shoulder joint */}
      <div
        className="pointer-events-none absolute z-10"
        style={{ left: `${lShoulder.x}%`, top: `${lShoulder.y}%`, transform: "translate(-110%, -30%)" }}
      >
        <span className="rounded-md bg-primary/25 px-2 py-0.5 text-[10px] font-medium text-primary ring-1 ring-primary/40 backdrop-blur">
          어깨 기준점
        </span>
      </div>

      {/* Animated scan sweep */}
      <div className="pointer-events-none absolute inset-x-6 top-6 bottom-6 overflow-hidden">
        <div className="absolute inset-x-0 h-16 animate-[scanSweep_3s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-primary/25 to-transparent" />
      </div>

      {/* Stage / guidance caption */}
      <div className="absolute inset-x-0 bottom-4 flex justify-center px-6">
        <p
          className={cn(
            "rounded-full px-4 py-1.5 text-center text-xs ring-1 backdrop-blur",
            alerting
              ? "bg-destructive/25 font-medium text-destructive ring-destructive/50"
              : "bg-background/70 text-foreground/90 ring-border",
          )}
        >
          {alerting
            ? "움직임 없음 · 위급 상황 분석 완료"
            : cameraError
              ? "카메라 권한 필요 · 스켈레톤 프리뷰 모드"
              : STAGE_CAPTION[stage]}
        </p>
      </div>

      {/* Floating camera controls */}
      <div className="absolute right-4 top-4 flex flex-col gap-2">
        <button
          type="button"
          aria-label="카메라 전환"
          onClick={() => setFacingMode((m) => (m === "user" ? "environment" : "user"))}
          className="flex size-9 items-center justify-center rounded-full bg-background/60 text-foreground/80 ring-1 ring-border backdrop-blur transition-colors hover:text-primary"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
        </button>
        {[
          { icon: ZoomIn, label: "확대" },
          { icon: Maximize2, label: "전체 화면" },
        ].map(({ icon: Icon, label }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            className="flex size-9 items-center justify-center rounded-full bg-background/60 text-foreground/80 ring-1 ring-border backdrop-blur transition-colors hover:text-primary"
          >
            <Icon className="size-4" aria-hidden="true" />
          </button>
        ))}
      </div>

      <style>{`
        @keyframes scanSweep {
          0% { transform: translateY(-4rem); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translateY(calc(100% + 4rem)); opacity: 0; }
        }
        @keyframes overlayPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.03); opacity: 0.92; }
        }
      `}</style>
    </section>
  )
}

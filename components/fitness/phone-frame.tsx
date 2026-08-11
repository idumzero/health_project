import type { ReactNode } from "react"

export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[oklch(0.12_0.015_240)] p-0 sm:p-6">
      <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-background sm:h-[860px] sm:max-w-[400px] sm:rounded-[2.5rem] sm:shadow-2xl sm:ring-8 sm:ring-[oklch(0.08_0.01_240)]">
        {/* Notch (only on framed desktop view) */}
        <div className="pointer-events-none absolute left-1/2 top-0 z-20 hidden h-6 w-36 -translate-x-1/2 rounded-b-2xl bg-[oklch(0.08_0.01_240)] sm:block" />
        {children}
      </div>
    </div>
  )
}

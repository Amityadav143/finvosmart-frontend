'use client'
/*
 * FINVOSMART — Finvosmart by Navgrow
 *
 * Copyright (c) 2025-2026 Navgrow Engineering Service Pvt. Ltd.
 * CIN: U29302WB2025PTC281015
 *
 * All rights reserved. This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this file,
 * via any medium, is strictly prohibited without prior written permission.
 */

import { AlertTriangle, CalendarX2, Clock3, Wallet } from 'lucide-react'
import type { MilestoneStatus, ProjectFlag, ProjectStatus, TimeStatus } from '@/types/projects'

/** The colours of a project's status: text and background. */
export const PROJECT_TONE: Record<ProjectStatus, [string, string]> = {
  PLANNING: ['#4f46e5', 'rgba(99,102,241,0.12)'],
  ACTIVE: ['#15803d', 'rgba(34,197,94,0.13)'],
  ON_HOLD: ['#b45309', 'rgba(245,158,11,0.15)'],
  COMPLETED: ['#1d4ed8', 'rgba(59,130,246,0.12)'],
  CANCELLED: ['#475569', 'rgba(100,116,139,0.14)'],
}

export function ProjectChip({ status, label }: { status: ProjectStatus; label: string }) {
  const [c, bg] = PROJECT_TONE[status] ?? PROJECT_TONE.PLANNING
  return <span className="badge" style={{ color: c, background: bg }} data-testid="project-status">{label}</span>
}

const MILESTONE_TONE: Record<MilestoneStatus, [string, string]> = {
  PENDING: ['#475569', 'rgba(100,116,139,0.12)'],
  IN_PROGRESS: ['#b45309', 'rgba(245,158,11,0.15)'],
  DONE: ['#15803d', 'rgba(34,197,94,0.13)'],
}

export function MilestoneChip({ status, label }: { status: MilestoneStatus; label: string }) {
  const [c, bg] = MILESTONE_TONE[status] ?? MILESTONE_TONE.PENDING
  return <span className="badge" style={{ color: c, background: bg }}>{label}</span>
}

const TIME_TONE: Record<TimeStatus, [string, string]> = {
  SUBMITTED: ['#1d4ed8', 'rgba(59,130,246,0.12)'],
  APPROVED: ['#15803d', 'rgba(34,197,94,0.13)'],
  REJECTED: ['#b91c1c', 'rgba(220,38,38,0.11)'],
}

export function TimeChip({ status, label }: { status: TimeStatus; label: string }) {
  const [c, bg] = TIME_TONE[status] ?? TIME_TONE.SUBMITTED
  return <span className="badge" style={{ color: c, background: bg }}>{label}</span>
}

const FLAG_ICON = { OVERDUE: CalendarX2, OVER_BUDGET: Wallet, OVER_HOURS: Clock3, LATE_MILESTONES: AlertTriangle } as const

/** What needs attention on a project: late, over budget, more hours than planned, milestones past their date. */
export function FlagChips({ flags, compact }: { flags: ProjectFlag[]; compact?: boolean }) {
  if (!flags.length) return null
  return (
    <div className="flex flex-wrap gap-1.5" data-testid="project-flags">
      {flags.map(f => {
        const Icon = FLAG_ICON[f.code] ?? AlertTriangle
        const serious = f.code === 'OVERDUE' || f.code === 'OVER_BUDGET'
        return (
          <span key={f.code} className="badge inline-flex items-center gap-1" title={f.text}
            style={{ color: serious ? '#b91c1c' : '#b45309', background: serious ? 'rgba(220,38,38,0.10)' : 'rgba(245,158,11,0.14)' }}>
            <Icon size={11} aria-hidden />{compact ? f.text.replace(/ by \d+ days?$/, '') : f.text}
          </span>
        )
      })}
    </div>
  )
}

/** A thin bar for a share done (0–100). */
export function Bar({ pct, color, label, testId }: { pct: number; color: string; label?: string; testId?: string }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)))
  return (
    <div role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={label} data-testid={testId}
      style={{ height: 6, borderRadius: 4, background: 'var(--bg-hover)', overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${p}%`, borderRadius: 4, background: color, transition: 'width .3s' }} />
    </div>
  )
}

const DAY = 86_400_000

/** Time elapsed between start and end — a schedule, not a measure of work done. */
export function schedule(start?: string | null, end?: string | null, status?: ProjectStatus, today = new Date()): { pct: number; label: string; late: boolean } | null {
  if (!start || !end) return null
  const s = new Date(start + 'T00:00:00').getTime(), e = new Date(end + 'T00:00:00').getTime()
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  if (e < s) return null
  if (status === 'COMPLETED') return { pct: 100, label: 'Completed', late: false }
  if (status === 'CANCELLED') return { pct: 0, label: 'Cancelled', late: false }
  if (now < s) return { pct: 0, label: `Starts in ${Math.ceil((s - now) / DAY)} days`, late: false }
  if (now > e) return { pct: 100, label: `Overdue by ${Math.round((now - e) / DAY)} days`, late: true }
  const left = Math.round((e - now) / DAY)
  return { pct: e === s ? 100 : ((now - s) / (e - s)) * 100, label: left === 0 ? 'Ends today' : `${left} ${left === 1 ? 'day' : 'days'} left`, late: false }
}

/** Hours as people write them: 7.5 h. */
export const hrs = (h?: number | null) => `${Number(h ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })} h`

/** A person's initials, for a small badge. */
export function initials(name?: string | null) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

export const MOVE_STYLE: Partial<Record<ProjectStatus, 'primary' | 'secondary' | 'danger'>> = {
  ACTIVE: 'primary', COMPLETED: 'primary', ON_HOLD: 'secondary', CANCELLED: 'danger', PLANNING: 'secondary',
}

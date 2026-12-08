'use client'
/*
 * FINVOSMART — India's Business Operating System
 *
 * Copyright (c) 2025-2026 Navgrow Engineering Service Pvt. Ltd.
 * CIN: U29302WB2025PTC281015
 *
 * All rights reserved. This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this file,
 * via any medium, is strictly prohibited without prior written permission.
 */

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { CalendarX2, Download, FolderOpen, Hourglass, IndianRupee, LayoutGrid, List, PauseCircle, PlayCircle, Plus, Search, Timer } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadError } from '@/components/ui/LoadError'
import { Pagination } from '@/components/ui/Pagination'
import { ProjectForm } from '@/components/projects/ProjectForm'
import { Bar, FlagChips, ProjectChip, hrs, initials, schedule } from '@/components/projects/ProjectParts'
import { projectsApi } from '@/lib/api/projects'
import { allPages } from '@/lib/api/allPages'
import { useIndustry } from '@/lib/hooks/useIndustry'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useUrlParams } from '@/lib/hooks/useUrlParams'
import { useDebounce } from '@/lib/hooks'
import { inr, todayIST } from '@/lib/money'
import { apiError, exportToCsv, formatDate } from '@/lib/utils'
import type { ProjectRow } from '@/types/projects'

const TABS: { key: string; label: string }[] = [
  { key: 'OPEN', label: 'Going on' }, { key: 'ACTIVE', label: 'Active' }, { key: 'PLANNING', label: 'Planning' }, { key: 'ON_HOLD', label: 'On hold' },
  { key: 'OVERDUE', label: 'Late' }, { key: 'COMPLETED', label: 'Completed' }, { key: 'CANCELLED', label: 'Cancelled' }, { key: '', label: 'All' },
]

export default function ProjectsPage() {
  return (
    <PermissionGate anyOf={['PROJECT_VIEW', 'PROJECT_CREATE', 'PROJECT_EDIT', 'PROJECT_MANAGE']} showDenied>
      <Projects />
    </PermissionGate>
  )
}

function Projects() {
  const router = useRouter()
  const qc = useQueryClient()
  // the sector's words ("Installations" for a solar installer, "Jobs" for a workshop)
  const ind = useIndustry()
  const many = ind.name('/projects', 'Projects'), one = ind.one('/projects', 'Project')
  const { canAny } = usePermissions()
  const canCreate = canAny('PROJECT_CREATE', 'PROJECT_MANAGE')
  const values = canAny('PROJECT_MANAGE', 'FINANCE_VIEW', 'INVOICE_VIEW')
  const [tab, setTab] = useState('OPEN')
  const [text, setText] = useState('')
  const q = useDebounce(text, 300)
  const [page, setPage] = useState(0)
  const [view, setView] = useState<'cards' | 'table'>(() => {
    try { return (localStorage.getItem('projects-view') as 'cards' | 'table') || 'cards' } catch { return 'cards' }
  })
  const [showCreate, setShowCreate] = useState(false)
  useUrlParams(p => { if (p.get('new') === '1' && canCreate) setShowCreate(true) })
  const pick = (v: 'cards' | 'table') => { setView(v); try { localStorage.setItem('projects-view', v) } catch { /* private window */ } }
  // the list as shown (its tab and search), every page of it, for a spreadsheet
  const [exporting, setExporting] = useState(false)
  const exportList = async () => {
    setExporting(true)
    try {
      const all = await allPages(n => projectsApi.list({ status: tab || undefined, q: q.trim() || undefined, page: n, size: 100 }))
      const made = exportToCsv(`${many.toLowerCase().replace(/\s+/g, '-')}-${todayIST()}`, all.map(p => ({
        Code: p.projectCode, Name: p.name, Client: p.customerName ?? 'Internal', Status: p.statusLabel, Manager: p.managerName ?? '',
        Starts: p.startDate ?? '', Ends: p.endDate ?? '', 'Milestones done': p.milestonesTotal ? `${p.milestonesDone} of ${p.milestonesTotal}` : '',
        'Hours logged': p.hoursLogged, 'Estimated hours': p.estimatedHours ?? '', 'Contract value': p.contractValue ?? '',
        ...(values ? { 'Billed (before GST)': p.billed ?? '', Costs: p.costs ?? '', Budget: p.budgetAmount ?? '' } : {}),
        'Needs attention': p.flags.map(f => f.text).join('; '),
      })))
      if (made > 0) toast.success(`${made.toLocaleString('en-IN')} ${made === 1 ? one.toLowerCase() : many.toLowerCase()} exported`)
      else if (made === 0) toast(`No ${many.toLowerCase()} to export`)
    } catch (e) {
      toast.error(apiError(e, 'The list could not be exported'))
    } finally {
      setExporting(false)
    }
  }

  const summary = useQuery({ queryKey: ['projects-summary'], queryFn: projectsApi.summary })
  const list = useQuery({
    queryKey: ['projects', tab, q, page],
    queryFn: () => projectsApi.list({ status: tab || undefined, q: q.trim() || undefined, page, size: 24 }),
    placeholderData: prev => prev,
  })
  const s = summary.data
  const rows = list.data?.content ?? []
  const stats = [
    { key: 'ACTIVE', label: 'Active', val: s?.active ?? 0, icon: PlayCircle, color: '#15803d' },
    { key: 'PLANNING', label: 'Planning', val: s?.planning ?? 0, icon: FolderOpen, color: '#4f46e5' },
    { key: 'ON_HOLD', label: 'On hold', val: s?.onHold ?? 0, icon: PauseCircle, color: '#b45309' },
    { key: 'OVERDUE', label: 'Late', val: s?.overdue ?? 0, icon: CalendarX2, color: (s?.overdue ?? 0) > 0 ? '#b91c1c' : 'var(--text-muted)' },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{many}</h1>
          <p className="page-subtitle">Schedules, milestones, hours and the money each one brings in and costs</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/timesheet" className="btn-secondary h-9 text-sm" data-testid="open-timesheet"><Timer className="w-4 h-4" aria-hidden />Timesheet</Link>
          {canCreate && <button className="btn-primary h-9 text-sm" onClick={() => setShowCreate(true)} data-testid="new-project"><Plus className="w-4 h-4" aria-hidden />New {one.toLowerCase()}</button>}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3" data-testid="project-stats">
        {stats.map(x => (
          <button key={x.key} type="button" className="card text-left" onClick={() => { setTab(x.key); setPage(0) }} aria-pressed={tab === x.key}
            style={{ outline: tab === x.key ? '2px solid var(--gold)' : undefined }}>
            <div className="flex items-center gap-2 mb-1"><x.icon className="w-4 h-4" style={{ color: x.color }} aria-hidden />
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{x.label}</span></div>
            <div className="text-xl font-bold" style={{ color: x.key === 'OVERDUE' && x.val > 0 ? '#b91c1c' : undefined }}>{summary.isLoading ? '…' : x.val}</div>
          </button>
        ))}
        {s?.values && (
          <div className="card">
            <div className="flex items-center gap-2 mb-1"><IndianRupee className="w-4 h-4" style={{ color: '#2563eb' }} aria-hidden />
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Value going on</span></div>
            <div className="text-xl font-bold">{inr(s.openValue ?? 0)}</div>
          </div>
        )}
        {(s?.timeWaiting ?? 0) > 0 && (
          <Link href="/timesheet?tab=approvals" className="card" data-testid="time-waiting">
            <div className="flex items-center gap-2 mb-1"><Hourglass className="w-4 h-4" style={{ color: '#1d4ed8' }} aria-hidden />
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Hours to approve</span></div>
            <div className="text-xl font-bold">{s!.timeWaiting} <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>lines</span></div>
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 p-1 rounded-xl flex-wrap" role="tablist" aria-label="Which projects" style={{ border: '1px solid var(--border)' }}>
          {TABS.map(t => (
            <button key={t.key || 'all'} role="tab" aria-selected={tab === t.key} onClick={() => { setTab(t.key); setPage(0) }} className="px-3 h-8 rounded-lg text-sm"
              style={{ background: tab === t.key ? 'var(--gold-muted)' : 'transparent', fontWeight: tab === t.key ? 600 : 400 }}>{t.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden />
            <input className="input h-9 w-64 pl-8" placeholder="Name, code or client" aria-label={`Find a ${one.toLowerCase()}`} value={text}
              onChange={e => { setText(e.target.value); setPage(0) }} data-testid="project-search" />
          </div>
          <div className="flex rounded-xl p-0.5" style={{ border: '1px solid var(--border)' }}>
            <button type="button" className="btn-icon w-8 h-8" aria-label="Show as cards" aria-pressed={view === 'cards'} onClick={() => pick('cards')}
              style={{ background: view === 'cards' ? 'var(--gold-muted)' : undefined }}><LayoutGrid size={15} /></button>
            <button type="button" className="btn-icon w-8 h-8" aria-label="Show as a table" aria-pressed={view === 'table'} onClick={() => pick('table')}
              style={{ background: view === 'table' ? 'var(--gold-muted)' : undefined }} data-testid="project-table-view"><List size={15} /></button>
          </div>
          <button type="button" className="btn-secondary h-9 text-sm" onClick={exportList} disabled={exporting || rows.length === 0} data-testid="project-export">
            <Download size={14} aria-hidden />{exporting ? 'Exporting…' : 'Export'}</button>
        </div>
      </div>

      {list.isError ? <LoadError error={list.error} what={many.toLowerCase()} onRetry={() => list.refetch()} />
        : list.isLoading ? <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading {many.toLowerCase()}…</div>
        : rows.length === 0 ? (
          <div className="card" style={{ padding: 0 }}>
            {q || tab !== 'OPEN'
              ? <EmptyState icon={Search} compact title={`No ${many.toLowerCase()} here`} description="Try another word, or another tab." />
              : <EmptyState icon={FolderOpen} title={`Run each ${one.toLowerCase()} from one page`}
                  description="Its schedule and milestones, the hours your team logs, the invoices raised and the bills paid for it — and the margin that leaves."
                  action={canCreate ? { label: `Create a ${one.toLowerCase()}`, onClick: () => setShowCreate(true) } : undefined} />}
          </div>
        ) : view === 'cards' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4" data-testid="project-cards">
            {rows.map(p => <ProjectCard key={p.id} p={p} />)}
          </div>
        ) : <ProjectTable rows={rows} values={values} />}

      {list.data && <Pagination currentPage={list.data.currentPage} totalPages={list.data.totalPages} totalElements={list.data.totalElements}
        pageSize={list.data.pageSize} onPageChange={setPage} />}

      {showCreate && <ProjectForm one={one} values={values} onClose={() => setShowCreate(false)} onSaved={p => {
        setShowCreate(false)
        qc.invalidateQueries({ queryKey: ['projects'] }); qc.invalidateQueries({ queryKey: ['projects-summary'] })
        router.push(`/projects/${p.id}`)
      }} />}
    </div>
  )
}

function ProjectCard({ p }: { p: ProjectRow }) {
  const sch = schedule(p.startDate, p.endDate, p.status)
  return (
    <Link href={`/projects/${p.id}`} className="card block hover:shadow-md transition-shadow" data-testid="project-card">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <p className="font-semibold truncate">{p.name}</p>
          <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
            <span className="font-mono">{p.projectCode}</span>{p.customerName ? ` · ${p.customerName}` : ' · Internal'}</p>
        </div>
        <ProjectChip status={p.status} label={p.statusLabel} />
      </div>
      <FlagChips flags={p.flags} compact />
      <div className="grid grid-cols-2 gap-3 mt-3 text-xs">
        <div>
          <div className="flex justify-between mb-1" style={{ color: 'var(--text-muted)' }}>
            <span>Milestones</span><span>{p.milestonesTotal ? `${p.milestonesDone}/${p.milestonesTotal}` : 'none yet'}</span></div>
          <Bar pct={p.progress} color="#15803d" label="Milestones done" />
        </div>
        <div>
          <div className="flex justify-between mb-1" style={{ color: 'var(--text-muted)' }}>
            <span>Schedule</span><span style={{ color: sch?.late ? '#b91c1c' : undefined }}>{sch?.label ?? (p.endDate ? `Ends ${formatDate(p.endDate)}` : 'No end date')}</span></div>
          <Bar pct={sch?.pct ?? 0} color={sch?.late ? '#ef4444' : '#6366f1'} label="Time elapsed" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
        {p.contractValue != null && <span>Value <b>{inr(p.contractValue)}</b></span>}
        {p.billed != null && <span>Billed <b>{inr(p.billed)}</b></span>}
        {p.costs != null && <span>Costs <b>{inr(p.costs)}</b></span>}
        <span>{hrs(p.hoursLogged)}{p.estimatedHours ? ` of ${hrs(p.estimatedHours)}` : ''}</span>
        {p.managerName && <span className="ml-auto inline-flex items-center gap-1.5" title={`Managed by ${p.managerName}`}>
          <span className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center" style={{ background: 'var(--gold-muted)' }}>{initials(p.managerName)}</span>
          {p.managerName}</span>}
      </div>
    </Link>
  )
}

function ProjectTable({ rows, values }: { rows: ProjectRow[]; values: boolean }) {
  const router = useRouter()
  return (
    <div className="table-wrap" data-testid="project-table">
      <table className="w-full text-sm">
        <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
          {['Code', 'Name', 'Client', 'Status', 'Manager', 'Ends', 'Milestones', 'Hours', ...(values ? ['Billed', 'Costs'] : []), 'Attention'].map(h =>
            <th key={h} className={`table-header ${['Billed', 'Costs', 'Hours'].includes(h) ? 'text-right' : ''}`}>{h}</th>)}
        </tr></thead>
        <tbody>
          {rows.map(p => (
            <tr key={p.id} className="table-row cursor-pointer" onClick={() => router.push(`/projects/${p.id}`)}>
              <td className="table-cell font-mono text-xs">{p.projectCode}</td>
              <td className="table-cell"><Link href={`/projects/${p.id}`} className="font-medium hover:underline" onClick={e => e.stopPropagation()}>{p.name}</Link></td>
              <td className="table-cell">{p.customerName ?? '—'}</td>
              <td className="table-cell"><ProjectChip status={p.status} label={p.statusLabel} /></td>
              <td className="table-cell">{p.managerName ?? '—'}</td>
              <td className="table-cell whitespace-nowrap">{p.endDate ? formatDate(p.endDate) : '—'}</td>
              <td className="table-cell whitespace-nowrap">{p.milestonesTotal ? `${p.milestonesDone}/${p.milestonesTotal} · ${p.progress}%` : '—'}</td>
              <td className="table-cell text-right whitespace-nowrap">{hrs(p.hoursLogged)}</td>
              {values && <td className="table-cell text-right whitespace-nowrap">{inr(p.billed ?? 0)}</td>}
              {values && <td className="table-cell text-right whitespace-nowrap">{inr(p.costs ?? 0)}</td>}
              <td className="table-cell"><FlagChips flags={p.flags} compact /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

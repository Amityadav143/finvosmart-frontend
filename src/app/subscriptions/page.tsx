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
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { AlertTriangle, CalendarCheck, Download, IndianRupee, PauseCircle, PlayCircle, Plus, Repeat, Search } from 'lucide-react'
import PlanGate from '@/components/ui/PlanGate'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadError } from '@/components/ui/LoadError'
import { Pagination } from '@/components/ui/Pagination'
import { RecurringChip } from '@/components/recurring/RecurringParts'
import { recurringApi } from '@/lib/api/recurring'
import { allPages } from '@/lib/api/allPages'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useUrlParams } from '@/lib/hooks/useUrlParams'
import { useDebounce } from '@/lib/hooks'
import { inr, todayIST } from '@/lib/money'
import { apiError, exportToCsv, formatDate } from '@/lib/utils'

const TABS: { key: string; label: string }[] = [
  { key: 'OPEN', label: 'Going on' }, { key: 'WEEK', label: 'Due this week' }, { key: 'ACTIVE', label: 'Running' }, { key: 'PAUSED', label: 'Paused' },
  { key: 'FAILING', label: 'Needs attention' }, { key: 'DONE', label: 'Finished or stopped' }, { key: '', label: 'All' },
]

export default function RecurringInvoicesPage() {
  return (
    <PermissionGate anyOf={['SUBSCRIPTIONS_VIEW', 'SUBSCRIPTIONS_ADMIN']} showDenied>
      <PlanGate feature="RECURRING_BILLING"><RecurringInvoices /></PlanGate>
    </PermissionGate>
  )
}

function RecurringInvoices() {
  const router = useRouter()
  const { canAny } = usePermissions()
  const canCreate = canAny('SUBSCRIPTIONS_ADMIN') && canAny('INVOICE_CREATE')
  const [tab, setTab] = useState('OPEN')
  const [text, setText] = useState('')
  const q = useDebounce(text, 300)
  const [page, setPage] = useState(0)
  useUrlParams(p => { if (p.get('new') === '1' && canCreate) router.push('/subscriptions/new') })
  const counts = useQuery({ queryKey: ['recurring-counts'], queryFn: recurringApi.counts })
  const list = useQuery({
    queryKey: ['recurring', tab, q, page],
    queryFn: () => recurringApi.list({ status: tab || undefined, q: q.trim() || undefined, page, size: 25 }),
    placeholderData: prev => prev,
  })
  const c = counts.data
  const rows = list.data?.content ?? []

  const [exporting, setExporting] = useState(false)
  const exportList = async () => {
    setExporting(true)
    try {
      const all = await allPages(n => recurringApi.list({ status: tab || undefined, q: q.trim() || undefined, page: n, size: 100 }))
      const made = exportToCsv(`recurring-invoices-${todayIST()}`, all.map(r => ({
        Number: r.scheduleNumber, Name: r.title, Customer: r.customerName, 'How often': r.everyLabel, 'First invoice': r.startDate, Ends: r.runsLabel,
        'Each invoice': r.modeLabel, Status: r.statusLabel, 'Next invoice': r.nextDate ?? '', 'Invoice total': r.invoiceTotal, 'A month': r.perMonth,
        'Invoices made': r.invoicesMade, 'Last made': r.lastRunOn ?? '', Problem: r.lastError ?? '',
      })))
      if (made > 0) toast.success(`${made.toLocaleString('en-IN')} ${made === 1 ? 'schedule' : 'schedules'} exported`)
      else if (made === 0) toast('No schedules to export')
    } catch (e) {
      toast.error(apiError(e, 'The list could not be exported'))
    } finally {
      setExporting(false)
    }
  }

  const stats = [
    { key: 'ACTIVE', label: 'Running', val: c?.running ?? 0, icon: PlayCircle, color: '#15803d' },
    { key: 'WEEK', label: 'Due this week', val: c?.dueWeek ?? 0, icon: CalendarCheck, color: '#1d4ed8' },
    { key: 'FAILING', label: 'Needs attention', val: c?.failing ?? 0, icon: AlertTriangle, color: (c?.failing ?? 0) > 0 ? '#b91c1c' : 'var(--text-muted)' },
    { key: 'PAUSED', label: 'Paused', val: c?.paused ?? 0, icon: PauseCircle, color: '#b45309' },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Recurring invoices</h1>
          <p className="page-subtitle">Retainers, rent, maintenance and subscriptions — invoiced by themselves on their days</p>
        </div>
        {canCreate && <Link href="/subscriptions/new" className="btn-primary h-9 text-sm" data-testid="new-schedule"><Plus className="w-4 h-4" aria-hidden />New schedule</Link>}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3" data-testid="recurring-stats">
        {stats.map(x => (
          <button key={x.label} type="button" className="card text-left" onClick={() => { setTab(x.key); setPage(0) }} aria-pressed={tab === x.key}
            style={{ outline: tab === x.key ? '2px solid var(--gold)' : undefined }}>
            <div className="flex items-center gap-2 mb-1"><x.icon className="w-4 h-4" style={{ color: x.color }} aria-hidden />
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{x.label}</span></div>
            <div className="text-xl font-bold" style={{ color: x.key === 'FAILING' && x.val > 0 ? '#b91c1c' : undefined }} data-testid={`stat-${x.label.toLowerCase().replace(/\s+/g, '-')}`}>
              {counts.isLoading ? '…' : x.val}</div>
          </button>
        ))}
        <div className="card">
          <div className="flex items-center gap-2 mb-1"><IndianRupee className="w-4 h-4" style={{ color: 'var(--gold)' }} aria-hidden />
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Billed a month</span></div>
          <div className="text-xl font-bold" data-testid="stat-month">{counts.isLoading ? '…' : inr(c?.perMonth ?? 0)}</div>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>by the running schedules, with GST</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 p-1 rounded-xl flex-wrap" role="tablist" aria-label="Which schedules" style={{ border: '1px solid var(--border)' }}>
          {TABS.map(t => (
            <button key={t.key || 'all'} role="tab" aria-selected={tab === t.key} onClick={() => { setTab(t.key); setPage(0) }} className="px-3 h-8 rounded-lg text-sm"
              style={{ background: tab === t.key ? 'var(--gold-muted)' : 'transparent', fontWeight: tab === t.key ? 600 : 400 }}>{t.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden />
            <input className="input h-9 w-64 pl-8" placeholder="Name, number or customer" aria-label="Find a schedule" value={text}
              onChange={e => { setText(e.target.value); setPage(0) }} data-testid="recurring-search" />
          </div>
          <button type="button" className="btn-secondary h-9 text-sm" onClick={exportList} disabled={exporting || rows.length === 0} data-testid="recurring-export">
            <Download size={14} aria-hidden />{exporting ? 'Exporting…' : 'Export'}</button>
        </div>
      </div>

      {list.isError ? <LoadError error={list.error} what="the schedules" onRetry={() => list.refetch()} />
        : list.isLoading ? <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading schedules…</div>
        : rows.length === 0 ? (
          <div className="card" style={{ padding: 0 }}>
            {q || tab !== 'OPEN'
              ? <EmptyState icon={Search} compact title="No schedules here" description="Try another word, or another tab." />
              : <EmptyState icon={Repeat} title="Invoice the same customer on the same days, without doing it by hand"
                  description="Set up the invoice once — a retainer, rent, an AMC, a subscription — choose how often, and each one is made on its day: kept as a draft to check, issued, or issued and emailed."
                  action={canCreate ? { label: 'Set up a schedule', onClick: () => router.push('/subscriptions/new') } : undefined} />}
          </div>
        ) : (
          <div className="table-wrap" data-testid="recurring-table">
            <table className="w-full text-sm">
              <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Schedule', 'Customer', 'How often', 'Next invoice', 'Each invoice', 'Made', 'Status'].map(h =>
                  <th key={h} className={`table-header ${h === 'Each invoice' || h === 'Made' ? 'text-right' : ''}`}>{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className="table-row cursor-pointer" onClick={() => router.push(`/subscriptions/${r.id}`)} data-testid="recurring-row">
                    <td className="table-cell">
                      <Link href={`/subscriptions/${r.id}`} className="font-medium hover:underline" onClick={e => e.stopPropagation()}>{r.title}</Link>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}><span className="font-mono">{r.scheduleNumber}</span> · {r.modeLabel.toLowerCase()}</p>
                    </td>
                    <td className="table-cell">{r.customerName}</td>
                    <td className="table-cell whitespace-nowrap">{r.everyLabel}<p className="text-xs" style={{ color: 'var(--text-muted)' }}>{r.runsLabel}</p></td>
                    <td className="table-cell whitespace-nowrap">{r.nextDate ? formatDate(r.nextDate) : '—'}</td>
                    <td className="table-cell text-right whitespace-nowrap font-mono">{inr(r.invoiceTotal)}</td>
                    <td className="table-cell text-right">{r.invoicesMade}</td>
                    <td className="table-cell">
                      <RecurringChip status={r.status} label={r.statusLabel} />
                      {r.lastError && (r.status === 'ACTIVE' || r.status === 'PAUSED') && (
                        <p className="text-xs mt-1 flex items-start gap-1" style={{ color: '#b91c1c' }} title={r.lastError} data-testid="recurring-row-error">
                          <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden /><span className="line-clamp-2">{r.lastError}</span></p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      {list.data && <Pagination currentPage={list.data.currentPage} totalPages={list.data.totalPages} totalElements={list.data.totalElements}
        pageSize={list.data.pageSize} onPageChange={setPage} />}
    </div>
  )
}

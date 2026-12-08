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

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ClipboardCheck, Download, Hourglass, IndianRupee, PencilLine, Plus, Receipt, Search, Wallet } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadError } from '@/components/ui/LoadError'
import { Pagination } from '@/components/ui/Pagination'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ClaimChip } from '@/components/expenses/ClaimParts'
import { expensesApi } from '@/lib/api/expenses'
import { allPages } from '@/lib/api/allPages'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useDebounce } from '@/lib/hooks'
import { inr, todayIST } from '@/lib/money'
import { apiError, exportToCsv, formatDate } from '@/lib/utils'
import type { ExpenseClaimScope } from '@/types/expenses'

const SCOPES: { key: ExpenseClaimScope; label: string }[] = [
  { key: 'MINE', label: 'My claims' }, { key: 'APPROVE', label: 'To approve' }, { key: 'PAY', label: 'To reimburse' }, { key: 'ALL', label: 'Everyone' },
]

export default function ExpenseClaimsPage() {
  return (
    <PermissionGate anyOf={['EXPENSE_VIEW', 'EXPENSE_SUBMIT', 'EXPENSE_APPROVE', 'EXPENSE_ADMIN', 'FINANCE_CREATE']} showDenied>
      <Suspense fallback={<SkeletonCard />}><Claims /></Suspense>
    </PermissionGate>
  )
}

function Claims() {
  const router = useRouter()
  const params = useSearchParams()
  const { canAny } = usePermissions()
  const canClaim = canAny('EXPENSE_SUBMIT', 'EXPENSE_ADMIN')
  const counts = useQuery({ queryKey: ['claim-counts'], queryFn: expensesApi.counts })
  const c = counts.data
  const scopes = SCOPES.filter(s => s.key === 'MINE' ? (c?.employee ?? true) : s.key === 'APPROVE' ? (c ? c.approver || c.toApprove > 0 : false)
    : s.key === 'PAY' ? !!c?.payer : !!c?.seesAll)
  // ?scope=APPROVE — where a notice points
  const [scope, setScope] = useState<ExpenseClaimScope | null>(() => {
    const s = params.get('scope')
    return s && SCOPES.some(x => x.key === s) ? (s as ExpenseClaimScope) : null
  })
  const shownScope: ExpenseClaimScope = scope && scopes.some(s => s.key === scope) ? scope : (c && c.toApprove > 0 && !c.employee ? 'APPROVE' : scopes[0]?.key ?? 'MINE')
  const [status, setStatus] = useState('')
  const [text, setText] = useState('')
  const q = useDebounce(text, 300)
  const [page, setPage] = useState(0)
  const list = useQuery({
    queryKey: ['claims', shownScope, status, q, page],
    queryFn: () => expensesApi.list({ scope: shownScope, status: status || undefined, q: q.trim() || undefined, page, size: 25 }),
    enabled: !!c, placeholderData: prev => prev,
  })
  const rows = list.data?.content ?? []
  const [exporting, setExporting] = useState(false)
  const exportList = async () => {
    setExporting(true)
    try {
      const all = await allPages(n => expensesApi.list({ scope: shownScope, status: status || undefined, q: q.trim() || undefined, page: n, size: 100 }))
      const made = exportToCsv(`expense-claims-${todayIST()}`, all.map(r => ({
        Number: r.claimNumber, For: r.title, Person: r.person, Status: r.statusLabel, Spends: r.lines, Receipts: r.receipts,
        'First day': r.firstDay ?? '', 'Last day': r.lastDay ?? '', Claimed: r.claimed, Approved: r.approved ?? '', Reimbursed: r.paidOn ?? '',
      })))
      if (made > 0) toast.success(`${made.toLocaleString('en-IN')} ${made === 1 ? 'claim' : 'claims'} exported`)
      else if (made === 0) toast('No claims to export')
    } catch (e) {
      toast.error(apiError(e, 'The list could not be exported'))
    } finally {
      setExporting(false)
    }
  }
  const pick = (s: ExpenseClaimScope) => { setScope(s); setPage(0); setStatus('') }
  const tiles = [
    ...(c?.employee ? [
      { label: 'To finish', val: String(c.mineToFinish), icon: PencilLine, color: '#b45309', go: () => { pick('MINE'); setStatus('OPEN') } },
      { label: 'Waiting for approval', val: String(c.mineWaiting), icon: Hourglass, color: '#1d4ed8', go: () => { pick('MINE'); setStatus('SUBMITTED') } },
      { label: 'Owed to you', val: inr(c.owedToMe), icon: Wallet, color: '#0f766e', go: () => { pick('MINE'); setStatus('APPROVED') } },
    ] : []),
    ...(c && (c.approver || c.toApprove > 0) ? [{ label: 'To approve', val: String(c.toApprove), icon: ClipboardCheck, color: c.toApprove > 0 ? '#b91c1c' : 'var(--text-muted)', go: () => pick('APPROVE') }] : []),
    ...(c?.payer ? [{ label: 'To reimburse', val: `${c.toPay} · ${inr(c.toPayAmount)}`, icon: IndianRupee, color: '#15803d', go: () => pick('PAY') }] : []),
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Expense claims</h1>
          <p className="page-subtitle">What you spend for the business — claimed with the receipts, approved, and paid back</p>
        </div>
        {canClaim && <Link href="/expense-claims/new" className="btn-primary h-9 text-sm" data-testid="new-claim"><Plus className="w-4 h-4" aria-hidden />New claim</Link>}
      </div>

      {tiles.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3" data-testid="claim-stats">
          {tiles.map(t => (
            <button key={t.label} type="button" className="card text-left" onClick={t.go}>
              <div className="flex items-center gap-2 mb-1"><t.icon className="w-4 h-4" style={{ color: t.color }} aria-hidden />
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.label}</span></div>
              <div className="text-xl font-bold" data-testid={`claim-stat-${t.label.toLowerCase().replace(/\s+/g, '-')}`}>{counts.isLoading ? '…' : t.val}</div>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 p-1 rounded-xl flex-wrap" role="tablist" aria-label="Which claims" style={{ border: '1px solid var(--border)' }}>
          {scopes.map(s => (
            <button key={s.key} role="tab" aria-selected={shownScope === s.key} onClick={() => pick(s.key)} className="px-3 h-8 rounded-lg text-sm"
              style={{ background: shownScope === s.key ? 'var(--gold-muted)' : 'transparent', fontWeight: shownScope === s.key ? 600 : 400 }}>
              {s.label}{s.key === 'APPROVE' && c && c.toApprove > 0 ? ` (${c.toApprove})` : s.key === 'PAY' && c && c.toPay > 0 ? ` (${c.toPay})` : ''}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {(shownScope === 'MINE' || shownScope === 'ALL') && (
            <select className="input h-9 w-40" value={status} onChange={e => { setStatus(e.target.value); setPage(0) }} aria-label="Status" data-testid="claim-status-filter">
              <option value="">Any status</option><option value="OPEN">Open</option><option value="DONE">Done</option>
              <option value="DRAFT">Drafts</option><option value="SUBMITTED">Waiting</option><option value="SENT_BACK">Sent back</option>
              <option value="APPROVED">Approved</option><option value="PAID">Reimbursed</option><option value="REJECTED">Rejected</option>
            </select>
          )}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden />
            <input className="input h-9 w-56 pl-8" placeholder="Number, name or person" aria-label="Find a claim" value={text}
              onChange={e => { setText(e.target.value); setPage(0) }} data-testid="claim-search" />
          </div>
          <button type="button" className="btn-secondary h-9 text-sm" onClick={exportList} disabled={exporting || rows.length === 0} data-testid="claim-export">
            <Download size={14} aria-hidden />{exporting ? 'Exporting…' : 'Export'}</button>
        </div>
      </div>

      {list.isError ? <LoadError error={list.error} what="the claims" onRetry={() => list.refetch()} />
        : !c || list.isLoading ? <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading claims…</div>
        : rows.length === 0 ? (
          <div className="card" style={{ padding: 0 }}>
            {q || status || shownScope !== 'MINE'
              ? <EmptyState icon={Search} compact title="No claims here" description={shownScope === 'APPROVE' ? 'Nothing is waiting for your decision.' : shownScope === 'PAY' ? 'No approved claim is waiting to be paid.' : 'Try another word or status.'} />
              : <EmptyState icon={Receipt} title="Claim back what you spent for the business"
                  description="Cabs, meals, hotels, fuel, a phone bill — add each spend with a photo of the bill, submit it to your manager, and see when it is approved and paid."
                  action={canClaim ? { label: 'Make a claim', onClick: () => router.push('/expense-claims/new') } : undefined} />}
          </div>
        ) : (
          <div className="table-wrap" data-testid="claim-table">
            <table className="w-full text-sm">
              <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Claim', ...(shownScope === 'MINE' ? [] : ['Person']), 'Spent', 'Claimed', 'Approved', 'Status'].map(h =>
                  <th key={h} className={`table-header ${h === 'Claimed' || h === 'Approved' ? 'text-right' : ''}`}>{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className="table-row cursor-pointer" onClick={() => router.push(`/expense-claims/${r.id}`)} data-testid="claim-row">
                    <td className="table-cell">
                      <Link href={`/expense-claims/${r.id}`} className="font-medium hover:underline" onClick={e => e.stopPropagation()}>{r.title}</Link>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}><span className="font-mono">{r.claimNumber}</span> · {r.lines} {r.lines === 1 ? 'spend' : 'spends'}
                        {r.receipts ? ` · ${r.receipts} ${r.receipts === 1 ? 'receipt' : 'receipts'}` : ' · no receipt'}</p>
                    </td>
                    {shownScope !== 'MINE' && <td className="table-cell">{r.person}</td>}
                    <td className="table-cell whitespace-nowrap text-xs">{r.firstDay ? (r.firstDay === r.lastDay ? formatDate(r.firstDay) : `${formatDate(r.firstDay)} – ${formatDate(r.lastDay)}`) : '—'}</td>
                    <td className="table-cell text-right font-mono whitespace-nowrap">{inr(r.claimed)}</td>
                    <td className="table-cell text-right font-mono whitespace-nowrap">{r.approved != null ? inr(r.approved) : '—'}</td>
                    <td className="table-cell"><ClaimChip status={r.status} label={r.statusLabel} />
                      {r.paidOn && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{formatDate(r.paidOn)}</p>}</td>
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

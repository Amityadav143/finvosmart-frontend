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
import { Building2, CalendarClock, Download, Plus, Search } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadError } from '@/components/ui/LoadError'
import { Pagination } from '@/components/ui/Pagination'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { AssetChip, RunModal, RunsTable } from '@/components/assets/AssetParts'
import { ASSET_CATEGORIES, assetsApi } from '@/lib/api/assets'
import { allPages } from '@/lib/api/allPages'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useDebounce } from '@/lib/hooks'
import { inr, todayIST } from '@/lib/money'
import { apiError, exportToCsv, formatDate } from '@/lib/utils'

const VIEW_PERMS = ['FINANCE_VIEW', 'FINANCE_REPORTS', 'FINANCE_CREATE', 'FINANCE_EDIT', 'FINANCE_APPROVE', 'FINANCE_ADMIN']
const TILE_LABELS = ['In use', 'Cost', 'Depreciation so far', 'Value in the books', 'Depreciation posted to']
interface Tile { label: string; val: string; sub?: string; go?: () => void }

export default function AssetsPage() {
  return (
    <PermissionGate anyOf={VIEW_PERMS} showDenied>
      <Suspense fallback={<SkeletonCard />}><Register /></Suspense>
    </PermissionGate>
  )
}

function Register() {
  const router = useRouter()
  const params = useSearchParams()
  const { canAny } = usePermissions()
  const canAdd = canAny('FINANCE_CREATE', 'FINANCE_ADMIN')
  const canRun = canAny('FINANCE_APPROVE', 'FINANCE_ADMIN')
  const [tab, setTab] = useState<'REGISTER' | 'RUNS'>(() => (params.get('tab') === 'runs' ? 'RUNS' : 'REGISTER'))
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('ACTIVE')
  const [kind, setKind] = useState('')
  const [text, setText] = useState('')
  const q = useDebounce(text, 300)
  const [page, setPage] = useState(0)
  const summary = useQuery({ queryKey: ['asset-summary'], queryFn: assetsApi.summary })
  const s = summary.data
  const list = useQuery({
    queryKey: ['assets', status, kind, q, page],
    queryFn: () => assetsApi.list({ status: status || 'ALL', category: kind || undefined, q: q.trim() || undefined, page, size: 25 }),
    placeholderData: prev => prev,
  })
  const rows = list.data?.content ?? []
  const [exporting, setExporting] = useState(false)
  const exportList = async () => {
    setExporting(true)
    try {
      const all = await allPages(n => assetsApi.list({ status: status || 'ALL', category: kind || undefined, q: q.trim() || undefined, page: n, size: 100 }))
      const made = exportToCsv(`fixed-assets-${todayIST()}`, all.map(r => ({
        Code: r.code ?? '', Asset: r.name, Kind: r.categoryLabel ?? '', 'Where it is': r.location ?? '', 'Who has it': r.custodian ?? '',
        'Bought on': r.purchaseDate, Cost: r.cost, 'Depreciation so far': r.accumulated, 'Value in the books': r.bookValue, Depreciation: r.basis,
        'Depreciated to': r.depreciatedTo ?? '', Status: r.statusLabel, 'Gone on': r.disposedOn ?? '',
      })))
      if (made > 0) toast.success(`${made.toLocaleString('en-IN')} ${made === 1 ? 'asset' : 'assets'} exported`)
      else if (made === 0) toast('No assets to export')
    } catch (e) {
      toast.error(apiError(e, 'The register could not be exported'))
    } finally {
      setExporting(false)
    }
  }
  const filtered = !!(q || kind || status !== 'ACTIVE')
  // the end of last month: depreciation behind that is worth a word (posting to any later day is up to them)
  const monthEnd = (() => { const [y, m] = todayIST().split('-').map(Number); const d = new Date(Date.UTC(y, m - 1, 0)); return d.toISOString().slice(0, 10) })()
  const tiles: Tile[] = s ? [
    { label: 'In use', val: String(s.inUse), sub: s.disposed ? `${s.disposed} sold or scrapped` : undefined, go: () => { setTab('REGISTER'); setStatus('ACTIVE'); setPage(0) } },
    { label: 'Cost', val: inr(s.cost) },
    { label: 'Depreciation so far', val: inr(s.accumulated) },
    { label: 'Value in the books', val: inr(s.bookValue) },
    { label: 'Depreciation posted to', val: s.depreciatedTo ? formatDate(s.depreciatedTo) : 'Not yet', sub: s.latestRun ? s.latestRun.number : undefined,
      go: () => setTab('RUNS') },
  ] : []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Fixed assets</h1>
          <p className="page-subtitle">What the business owns and uses — its value, depreciated and posted to your books</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canRun && s && s.inUse > 0 && (
            <button type="button" className="btn-secondary h-9 text-sm" onClick={() => setRunning(true)} data-testid="run-open">
              <CalendarClock className="w-4 h-4" aria-hidden />Post depreciation</button>
          )}
          {canAdd && <Link href="/assets/new" className="btn-primary h-9 text-sm" data-testid="new-asset"><Plus className="w-4 h-4" aria-hidden />Add asset</Link>}
        </div>
      </div>

      {summary.isError ? <LoadError error={summary.error} what="the register's totals" onRetry={() => summary.refetch()} /> : (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3" data-testid="asset-stats">
          {(s ? tiles : TILE_LABELS.map(label => ({ label, val: '…' } as Tile))).map(t => {
            const body = (
              <>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.label}</span>
                <div className="text-xl font-bold" data-testid={`asset-stat-${t.label.toLowerCase().replace(/\s+/g, '-')}`}>{t.val}</div>
                {t.sub && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.sub}</p>}
              </>
            )
            return t.go
              ? <button key={t.label} type="button" className="card text-left" onClick={t.go}>{body}</button>
              : <div key={t.label} className="card">{body}</div>
          })}
        </div>
      )}
      {s && s.inUse > 0 && canRun && (!s.depreciatedTo || s.depreciatedTo < monthEnd) && (
        <div className="rounded-xl px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2" role="status" data-testid="asset-due"
          style={{ background: 'rgba(180,83,9,0.07)', border: '1px solid rgba(180,83,9,0.25)' }}>
          <span>{s.depreciatedTo ? `Depreciation is posted up to ${formatDate(s.depreciatedTo)}.` : 'No depreciation is posted yet.'} Post it up to {formatDate(monthEnd)} so your books show what your assets are worth.</span>
          <button type="button" className="btn-secondary h-8 text-sm" onClick={() => setRunning(true)}>Post depreciation</button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 p-1 rounded-xl" role="tablist" aria-label="Register or runs" style={{ border: '1px solid var(--border)' }}>
          {([['REGISTER', 'Register'], ['RUNS', 'Depreciation runs']] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="px-3 h-8 rounded-lg text-sm" data-testid={`asset-tab-${k.toLowerCase()}`}
              style={{ background: tab === k ? 'var(--gold-muted)' : 'transparent', fontWeight: tab === k ? 600 : 400 }}>{label}</button>
          ))}
        </div>
        {tab === 'REGISTER' && (
          <div className="flex flex-wrap items-center gap-2">
            <select className="input h-9 w-40" value={status} onChange={e => { setStatus(e.target.value); setPage(0) }} aria-label="Status" data-testid="asset-status-filter">
              <option value="ACTIVE">In use</option><option value="DISPOSED">Sold or scrapped</option><option value="">All</option>
            </select>
            <select className="input h-9 w-48" value={kind} onChange={e => { setKind(e.target.value); setPage(0) }} aria-label="Kind" data-testid="asset-kind-filter">
              <option value="">Every kind</option>
              {ASSET_CATEGORIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden />
              <input className="input h-9 w-56 pl-8" placeholder="Code, name, place or person" aria-label="Find an asset" value={text}
                onChange={e => { setText(e.target.value); setPage(0) }} data-testid="asset-search" />
            </div>
            <button type="button" className="btn-secondary h-9 text-sm" onClick={exportList} disabled={exporting || rows.length === 0} data-testid="asset-export">
              <Download size={14} aria-hidden />{exporting ? 'Exporting…' : 'Export'}</button>
          </div>
        )}
      </div>

      {tab === 'RUNS' ? <RunsTable /> : list.isError ? <LoadError error={list.error} what="the register" onRetry={() => list.refetch()} />
        : list.isLoading ? <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading the register…</div>
        : rows.length === 0 ? (
          <div className="card" style={{ padding: 0 }}>
            {filtered
              ? <EmptyState icon={Search} compact title="No assets here" description="Try another word, kind or status." />
              : <EmptyState icon={Building2} title="Keep a register of what the business owns"
                  description="Laptops, furniture, vehicles, machines, a building — add each with what it cost and how it is depreciated. Depreciation is worked out by the day and posted to your books, and a sale or scrapping is booked with its gain or loss."
                  action={canAdd ? { label: 'Add your first asset', onClick: () => router.push('/assets/new') } : undefined} />}
          </div>
        ) : (
          <div className="table-wrap" data-testid="asset-table">
            <table className="w-full text-sm">
              <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Asset', 'Where · who', 'Bought', 'Cost', 'Depreciation', 'Value', 'Status'].map(h =>
                  <th key={h} className={`table-header ${['Cost', 'Depreciation', 'Value'].includes(h) ? 'text-right' : ''}`}>{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className="table-row cursor-pointer" onClick={() => router.push(`/assets/${r.id}`)} data-testid="asset-row">
                    <td className="table-cell">
                      <Link href={`/assets/${r.id}`} className="font-medium hover:underline" onClick={e => e.stopPropagation()}>{r.name}</Link>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{r.code && <span className="font-mono">{r.code} · </span>}{r.categoryLabel ?? '—'} · {r.basis}</p>
                    </td>
                    <td className="table-cell text-xs">{[r.location, r.custodian].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="table-cell whitespace-nowrap text-xs">{formatDate(r.purchaseDate)}</td>
                    <td className="table-cell text-right font-mono whitespace-nowrap">{inr(r.cost)}</td>
                    <td className="table-cell text-right font-mono whitespace-nowrap">{inr(r.accumulated)}</td>
                    <td className="table-cell text-right font-mono whitespace-nowrap font-semibold">{inr(r.bookValue)}</td>
                    <td className="table-cell"><AssetChip status={r.status} label={r.statusLabel} />
                      {r.disposedOn ? <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{formatDate(r.disposedOn)}</p>
                        : r.depreciatedTo ? <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>to {formatDate(r.depreciatedTo)}</p> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      {tab === 'REGISTER' && list.data && <Pagination currentPage={list.data.currentPage} totalPages={list.data.totalPages} totalElements={list.data.totalElements}
        pageSize={list.data.pageSize} onPageChange={setPage} />}

      {tab === 'REGISTER' && s && (s.byCategory?.length ?? 0) > 1 && (
        <section className="card" data-testid="asset-by-kind">
          <h2 className="font-semibold text-sm mb-2">Value in the books by kind</h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-sm">
            {(s.byCategory ?? []).map(k => (
              <li key={k.category ?? k.label} className="flex justify-between gap-3">
                {ASSET_CATEGORIES.some(c => c.code === k.category)
                  ? <button type="button" className="hover:underline text-left" onClick={() => { setKind(k.category ?? ''); setStatus('ACTIVE'); setPage(0) }}>
                      {k.label} <span style={{ color: 'var(--text-muted)' }}>· {k.count}</span></button>
                  : <span>{k.label} <span style={{ color: 'var(--text-muted)' }}>· {k.count}</span></span>}
                <span className="font-mono">{inr(k.bookValue)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {running && <RunModal suggested={s?.suggestedUpTo} lastUpTo={s?.depreciatedTo} onClose={() => setRunning(false)} />}
    </div>
  )
}

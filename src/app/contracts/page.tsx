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

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { AlertTriangle, BellRing, CheckCircle2, Download, FileClock, FileText, FileX2, IndianRupee, Paperclip, Plus, RefreshCw, Search } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadError } from '@/components/ui/LoadError'
import { Pagination } from '@/components/ui/Pagination'
import { ContractForm } from '@/components/contracts/ContractForm'
import { ContractChip, FREQUENCIES, PARTY_WORD, TYPES, daysLeftText, money } from '@/components/contracts/ContractParts'
import { contractsApi } from '@/lib/api/contracts'
import { allPages } from '@/lib/api/allPages'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useUrlParams } from '@/lib/hooks/useUrlParams'
import { useDebounce } from '@/lib/hooks'
import { inr, todayIST } from '@/lib/money'
import { apiError, exportToCsv, formatDate } from '@/lib/utils'
import type { ContractRow } from '@/types/contracts'

const TABS = [
  { key: 'ACTIVE', label: 'Running' }, { key: 'DUE', label: 'Due for renewal' }, { key: 'PENDING', label: 'Drafts & review' },
  { key: 'ENDED', label: 'Ended' }, { key: '', label: 'All' },
]

export default function ContractsPage() {
  return (
    <PermissionGate anyOf={['CONTRACT_VIEW', 'CONTRACT_MANAGE', 'SETTINGS_COMPANY', 'FINANCE_VIEW', 'PROCUREMENT_VIEW']} showDenied>
      <Suspense fallback={<div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading contracts…</div>}><Contracts /></Suspense>
    </PermissionGate>
  )
}

function Contracts() {
  const router = useRouter()
  const qc = useQueryClient()
  const { canAny } = usePermissions()
  const manage = canAny('CONTRACT_MANAGE', 'SETTINGS_COMPANY')
  // ?tab=DUE, ?tab=EXPIRED… from a tile, a notice or another page — read again when such a link is followed here
  const params = useSearchParams()
  const asked = params.get('tab')
  const askedTab = asked && (TABS.some(x => x.key === asked) || asked === 'EXPIRED') ? asked : null
  const [tab, setTab] = useState(askedTab ?? 'ACTIVE')
  const [type, setType] = useState('')
  const [partyType, setPartyType] = useState('')
  const [text, setText] = useState('')
  const q = useDebounce(text, 300)
  const [page, setPage] = useState(0)
  const [showNew, setShowNew] = useState(false)
  useEffect(() => { if (askedTab) { setTab(askedTab); setPage(0) } }, [askedTab])
  useUrlParams(p => { if (p.get('new') === '1' && manage) setShowNew(true) })
  const counts = useQuery({ queryKey: ['contracts-counts'], queryFn: contractsApi.counts })
  const due = useQuery({ queryKey: ['contracts-expiring'], queryFn: contractsApi.dueSoon })
  // the register as shown (its tab, kind, party and search), every page of it, for a spreadsheet
  const [exporting, setExporting] = useState(false)
  const exportList = async () => {
    setExporting(true)
    try {
      const all = await allPages(n => contractsApi.list({ status: tab || undefined, type: type || undefined, partyType: partyType || undefined,
        q: q.trim() || undefined, page: n, size: 200 }))
      const made = exportToCsv(`contracts-${todayIST()}`, all.map(r => ({
        Number: r.contractNumber ?? '', Title: r.title, Kind: r.typeLabel, With: r.partyName, 'Party is': r.partyType ? PARTY_WORD[r.partyType] : '',
        GSTIN: r.partyGstin ?? '', Status: r.statusLabel, Starts: r.startDate, Ends: r.endDate ?? '', 'Days left': r.daysLeft ?? '',
        'Notice period (days)': r.noticePeriodDays ?? '', 'Notice by': r.noticeBy ?? '', 'Renews by itself': r.autoRenew ? 'Yes' : 'No',
        Value: r.contractValue ?? '', Currency: r.currency, Billed: FREQUENCIES.find(f => f.value === (r.billingFrequency ?? ''))?.label ?? '',
        Files: r.documents, 'Looked after by': r.ownerName ?? '',
      })))
      if (made > 0) toast.success(`${made.toLocaleString('en-IN')} ${made === 1 ? 'contract' : 'contracts'} exported`)
      else if (made === 0) toast('No contracts to export')
    } catch (e) {
      toast.error(apiError(e, 'The register could not be exported'))
    } finally {
      setExporting(false)
    }
  }
  const list = useQuery({
    queryKey: ['contracts', tab, type, partyType, q, page],
    queryFn: () => contractsApi.list({ status: tab || undefined, type: type || undefined, partyType: partyType || undefined, q: q.trim() || undefined, page, size: 20 }),
    placeholderData: prev => prev,
  })
  const c = counts.data
  const rows = list.data?.content ?? []
  const tiles = [
    { key: 'ACTIVE', label: 'Running', val: c?.active, icon: CheckCircle2, color: '#15803d' },
    { key: 'DUE', label: 'Due for renewal', val: c?.dueSoon, icon: BellRing, color: (c?.dueSoon ?? 0) > 0 ? '#b45309' : 'var(--text-muted)' },
    { key: 'PENDING', label: 'Drafts & review', val: c?.pending, icon: FileClock, color: '#1d4ed8' },
    { key: 'EXPIRED', label: 'Expired, not renewed', val: c?.expired, icon: FileX2, color: (c?.expired ?? 0) > 0 ? '#b91c1c' : 'var(--text-muted)' },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">Contracts</h1>
          <p className="page-subtitle">Agreements with customers, suppliers and others — their files, renewals, notice periods and what has been billed under them</p>
        </div>
        {manage && <button className="btn-primary h-9" onClick={() => setShowNew(true)} data-testid="new-contract"><Plus size={15} aria-hidden />New contract</button>}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3" data-testid="contract-counts">
        {tiles.map(t => (
          <button key={t.key} type="button" className="card text-left" onClick={() => { setTab(t.key); setPage(0) }} aria-pressed={tab === t.key}
            style={{ outline: tab === t.key ? '2px solid var(--gold)' : undefined }}>
            <div className="flex items-center gap-2 mb-1"><t.icon className="w-4 h-4" style={{ color: t.color }} aria-hidden />
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t.label}</span></div>
            <div className="text-xl font-bold">{counts.isLoading ? '…' : t.val ?? 0}</div>
          </button>
        ))}
        <div className="card">
          <div className="flex items-center gap-2 mb-1"><IndianRupee className="w-4 h-4" style={{ color: '#2563eb' }} aria-hidden />
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Value running</span></div>
          <div className="text-xl font-bold">{inr(c?.activeValue ?? 0)}</div>
        </div>
      </div>

      {(due.data?.length ?? 0) > 0 && (
        <div className="rounded-xl px-4 py-3" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)' }} data-testid="contracts-due">
          <p className="text-sm font-semibold flex items-center gap-2 mb-2" style={{ color: '#92400e' }}><AlertTriangle size={15} aria-hidden />
            {due.data!.length} {due.data!.length === 1 ? 'contract is' : 'contracts are'} near the end — renew, give notice or let them run out</p>
          <div className="flex flex-wrap gap-2">
            {due.data!.slice(0, 8).map(x => {
              const d = daysLeftText(x.daysLeft, x.status)
              return (
                <Link key={x.id} href={`/contracts/${x.id}`} className="rounded-lg px-3 py-1.5 text-xs inline-flex items-center gap-2" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                  <b>{x.partyName}</b><span style={{ color: 'var(--text-muted)' }}>{x.title}</span>
                  {d && <span style={{ color: d.color, fontWeight: 700 }}>{d.text}</span>}
                  {x.noticeBy && <span style={{ color: '#b91c1c' }}>notice by {formatDate(x.noticeBy)}</span>}
                  {x.autoRenew && <RefreshCw size={11} aria-label="renews by itself" />}
                </Link>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 p-1 rounded-xl flex-wrap" role="tablist" aria-label="Which contracts" style={{ border: '1px solid var(--border)' }}>
          {TABS.map(t => (
            <button key={t.key || 'all'} role="tab" aria-selected={tab === t.key} onClick={() => { setTab(t.key); setPage(0) }} className="px-3 h-8 rounded-lg text-sm"
              style={{ background: tab === t.key ? 'var(--gold-muted)' : 'transparent', fontWeight: tab === t.key ? 600 : 400 }}>{t.label}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden />
            <input className="input h-9 w-60 pl-8" placeholder="Title, party or number" aria-label="Find a contract" value={text}
              onChange={e => { setText(e.target.value); setPage(0) }} data-testid="contract-search" />
          </div>
          <select className="input h-9 w-44" value={type} onChange={e => { setType(e.target.value); setPage(0) }} aria-label="Kind of contract">
            <option value="">Every kind</option>{TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
          <select className="input h-9 w-36" value={partyType} onChange={e => { setPartyType(e.target.value); setPage(0) }} aria-label="With">
            <option value="">With anyone</option><option value="CUSTOMER">Customers</option><option value="VENDOR">Suppliers</option>
            <option value="EMPLOYEE">Staff</option><option value="OTHER">Others</option></select>
          <button type="button" className="btn-secondary h-9 text-sm" onClick={exportList} disabled={exporting || (list.data?.content.length ?? 0) === 0}
            data-testid="contract-export"><Download size={14} aria-hidden />{exporting ? 'Exporting…' : 'Export'}</button>
        </div>
      </div>

      {list.isError ? <LoadError error={list.error} what="contracts" onRetry={() => list.refetch()} />
        : list.isLoading ? <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading contracts…</div>
        : rows.length === 0 ? (
          <div className="card" style={{ padding: 0 }}>
            {q || type || partyType || tab !== 'ACTIVE'
              ? <EmptyState icon={Search} compact title="No contracts here" description="Try another word or tab, or clear the filters." />
              : <EmptyState icon={FileText} title="Keep every agreement and its renewal date in one place"
                  description="AMCs, leases, supplier and service contracts — the signed copy, the value and how it is billed, and a reminder before each one ends or its notice is due."
                  action={manage ? { label: 'Add a contract', onClick: () => setShowNew(true) } : undefined} />}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="w-full text-sm" data-testid="contract-table">
              <thead><tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Contract', 'With', 'Term', 'Value', 'Status', 'Looked after by'].map(h => <th key={h} className={`table-header ${h === 'Value' ? 'text-right' : ''}`}>{h}</th>)}
              </tr></thead>
              <tbody>{rows.map(r => <ContractLine key={r.id} r={r} onOpen={() => router.push(`/contracts/${r.id}`)} />)}</tbody>
            </table>
          </div>
        )}
      {list.data && <Pagination currentPage={list.data.currentPage} totalPages={list.data.totalPages} totalElements={list.data.totalElements}
        pageSize={list.data.pageSize} onPageChange={setPage} />}

      {showNew && <ContractForm onClose={() => setShowNew(false)} onSaved={x => {
        setShowNew(false)
        qc.invalidateQueries({ queryKey: ['contracts'] }); qc.invalidateQueries({ queryKey: ['contracts-counts'] })
        router.push(`/contracts/${x.id}`)
      }} />}
    </div>
  )
}

function ContractLine({ r, onOpen }: { r: ContractRow; onOpen: () => void }) {
  const d = daysLeftText(r.daysLeft, r.status)
  return (
    <tr className="table-row cursor-pointer" onClick={onOpen} data-testid="contract-row">
      <td className="table-cell">
        <Link href={`/contracts/${r.id}`} className="font-medium hover:underline" onClick={e => e.stopPropagation()}>{r.title}</Link>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}><span className="font-mono">{r.contractNumber ?? '—'}</span> · {r.typeLabel}
          {r.documents > 0 && <> · <Paperclip size={10} className="inline" aria-hidden /> {r.documents}</>}</p>
      </td>
      <td className="table-cell">{r.partyName}<p className="text-xs" style={{ color: 'var(--text-muted)' }}>{r.partyType ? PARTY_WORD[r.partyType] : ''}</p></td>
      <td className="table-cell whitespace-nowrap">
        {formatDate(r.startDate)} → {r.endDate ? formatDate(r.endDate) : 'no end'}
        <p className="text-xs">{d && <span style={{ color: d.color, fontWeight: 600 }}>{d.text}</span>}
          {r.reminderDue && r.noticeBy && <span style={{ color: '#b91c1c' }}> · notice by {formatDate(r.noticeBy)}</span>}
          {r.autoRenew && <span style={{ color: 'var(--text-muted)' }}> · renews by itself</span>}</p>
      </td>
      <td className="table-cell text-right whitespace-nowrap">{money(r.contractValue, r.currency)}
        {r.billingFrequency && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{r.billingFrequency.replace('_', '-').toLowerCase().replace('one-time', 'once')}</p>}</td>
      <td className="table-cell"><ContractChip status={r.status} label={r.statusLabel} />{r.reminderDue && <BellRing size={12} className="inline ml-1" style={{ color: '#b45309' }} aria-label="due for a reminder" />}</td>
      <td className="table-cell text-xs" style={{ color: 'var(--text-muted)' }}>{r.ownerName ?? ''}</td>
    </tr>
  )
}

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

/**
 * A list of one kind of sales document (lib/salesDocs): invoices, quotations, proforma invoices, delivery challans,
 * or credit and debit notes — each list showing only its own documents, with its own figures, filters and "New"
 * button. Invoices keep what is owed and the last six months; quotations, proformas and challans say which are not
 * invoiced yet; notes can be narrowed to credit or debit notes.
 */
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import toast from 'react-hot-toast'
import { AlertTriangle, CheckCircle2, Clock, Download, FileText, Hourglass, Plus, Send } from 'lucide-react'
import { invoicingApi } from '@/lib/api/invoicing'
import { useBranchPicks } from '@/lib/api/branches'
import { api } from '@/lib/api/client'
import { DataTable } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { SearchInput } from '@/components/ui/SearchInput'
import { Pagination } from '@/components/ui/Pagination'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useIndustry } from '@/lib/hooks/useIndustry'
import { useDebounce } from '@/lib/hooks'
import { formatDate, downloadBlob, apiError } from '@/lib/utils'
import { DOC_LABEL, STATUS_LABEL, inr, statusLabel, todayIST } from '@/lib/money'
import { documentsAllowed } from '@/lib/billing/documentsGate'
import { SALES_LISTS, type SalesListKey } from '@/lib/salesDocs'
import type { Invoice, InvoiceStats } from '@/types'

/** 1 April of the current Indian financial year. */
const fyStart = (today: string) => {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7))
  return `${m >= 4 ? y : y - 1}-04-01`
}

const monthLabel = (ym: string) => new Date(ym + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })

/** A figure above the list; clicking it narrows the list to its status, or to those not invoiced yet (again: all). */
interface Figure { status: string; label: string; icon: React.ElementType; color: string; value: (s?: InvoiceStats) => number }
const OPEN = 'NOT_INVOICED'

const FIGURES: Record<SalesListKey, Figure[]> = {
  invoices: [
    { status: 'OVERDUE', label: 'Overdue', icon: AlertTriangle, color: '#dc2626', value: s => s?.overdue ?? 0 },
    { status: 'SENT', label: 'Sent', icon: Send, color: '#2563eb', value: s => s?.sent ?? 0 },
    { status: 'PARTIAL', label: 'Part paid', icon: Clock, color: '#d97706', value: s => s?.partial ?? 0 },
    { status: 'PAID', label: 'Paid', icon: CheckCircle2, color: '#16a34a', value: s => s?.paid ?? 0 },
  ],
  quotations: [
    { status: OPEN, label: 'Sent, not yet invoiced', icon: Hourglass, color: '#2563eb', value: s => s?.notInvoiced ?? 0 },
    { status: 'DRAFT', label: 'Drafts', icon: FileText, color: '#64748b', value: s => s?.draft ?? 0 },
  ],
  proforma: [
    { status: OPEN, label: 'Sent, not yet invoiced', icon: Hourglass, color: '#2563eb', value: s => s?.notInvoiced ?? 0 },
    { status: 'DRAFT', label: 'Drafts', icon: FileText, color: '#64748b', value: s => s?.draft ?? 0 },
  ],
  challans: [
    { status: OPEN, label: 'Goods sent, not yet invoiced', icon: Hourglass, color: '#d97706', value: s => s?.notInvoiced ?? 0 },
    { status: 'DRAFT', label: 'Drafts', icon: FileText, color: '#64748b', value: s => s?.draft ?? 0 },
  ],
  notes: [
    { status: 'SENT', label: 'Issued, credit unused', icon: Send, color: '#2563eb', value: s => s?.sent ?? 0 },
    { status: 'DRAFT', label: 'Drafts', icon: FileText, color: '#64748b', value: s => s?.draft ?? 0 },
  ],
}

/** Where a quotation, proforma or challan stands: invoiced, accepted, expired, or its own status. */
function ConvertibleStatus({ d, today }: { d: Invoice; today: string }) {
  if (d.convertedToId) return <Badge variant="success">Invoiced · {d.convertedToNumber}</Badge>
  if (d.acceptedAt && d.status !== 'CANCELLED') return <Badge variant="info">Accepted · {d.acceptedBy}</Badge>
  if (d.invoiceType !== 'DELIVERY_CHALLAN' && d.status !== 'DRAFT' && d.status !== 'CANCELLED' && d.dueDate && d.dueDate < today)
    return <Badge variant="warning">Expired</Badge>
  if (d.invoiceType === 'DELIVERY_CHALLAN' && d.status !== 'DRAFT' && d.status !== 'CANCELLED') return <Badge variant="warning">To invoice</Badge>
  const s = d.status === 'OVERDUE' ? 'SENT' : d.status
  return <StatusBadge status={s} label={d.invoiceType === 'DELIVERY_CHALLAN' && s === 'SENT' ? 'Issued' : STATUS_LABEL[s]} />
}

export function SalesDocList({ listKey }: { listKey: SalesListKey }) {
  const list = SALES_LISTS[listKey]
  const { can } = usePermissions()
  const ind = useIndustry()                     // "Patient bills" in a clinic
  const router = useRouter()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState('')                 // credit and debit notes: one of the two
  const [branch, setBranch] = useState('')             // a branch's documents (once branches are set up)
  const branches = useBranchPicks()
  const query = useDebounce(search, 350)
  const invoices = listKey === 'invoices'

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['invoices', listKey, page, status, kind, query, branch],
    queryFn: () => invoicingApi.list({ page, size: 20, status: status && status !== OPEN ? status : undefined, notInvoiced: status === OPEN || undefined,
      query: query || undefined, branchId: branch || undefined, ...(kind ? { invoiceType: kind } : { invoiceTypes: list.types }) }),
  })
  const { data: stats } = useQuery({ queryKey: ['inv-stats', listKey], queryFn: () => invoicingApi.stats(list.types) })
  const monthly = (stats?.monthly ?? []).map(m => ({ month: monthLabel(m.month), amount: Number(m.amount) }))
  const hasMonthly = monthly.some(m => m.amount !== 0)

  const exportCsv = async () => {
    if (!documentsAllowed()) return                     // exports come with a plan: the dialog says so
    try {
      const res = await api.get('/invoices/export/csv', { params: { from: fyStart(todayIST()), to: todayIST() }, responseType: 'blob' })
      downloadBlob(res.data, `invoices_${todayIST()}.csv`)
    } catch (e) { toast.error(apiError(e, 'The invoices could not be exported')) }
  }

  const today = todayIST()
  const number = {
    header: 'Number',
    render: (d: Invoice) => (
      <div>
        <p className="font-mono text-sm font-semibold" style={{ color: 'var(--gold)' }}>{d.invoiceNumber}</p>
        {(list.types.length > 1 && d.invoiceType !== list.types[0] || listKey === 'notes') &&
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{DOC_LABEL[d.invoiceType] ?? d.invoiceType}</p>}
      </div>
    ),
  }
  const customer = {
    header: 'Customer',
    render: (d: Invoice) => (
      <div>
        <p className="font-medium text-sm">{d.customerName}</p>
        {d.customerGstin && <p className="text-xs font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{d.customerGstin}</p>}
      </div>
    ),
  }
  const date = { header: 'Date', render: (d: Invoice) => <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{formatDate(d.invoiceDate)}</span> }
  const total = (header: string) => ({ header, className: 'text-right', render: (d: Invoice) => <span className="font-mono text-sm">{inr(d.totalAmount)}</span> })
  const columns = invoices ? [
    number, customer, date,
    {
      header: 'Due',
      render: (d: Invoice) => {
        const late = d.dueDate && d.dueDate < today && Number(d.outstanding) > 0 && !['DRAFT', 'CANCELLED', 'PAID'].includes(d.status)
        return <span className="text-xs" style={{ color: late ? '#dc2626' : 'var(--text-secondary)', fontWeight: late ? 600 : 400 }}>{formatDate(d.dueDate)}</span>
      },
    },
    total('Total'),
    {
      header: 'Balance', className: 'text-right',
      render: (d: Invoice) => d.status === 'DRAFT' || d.status === 'CANCELLED'
        ? <span className="text-xs" style={{ color: 'var(--text-muted)' }}>—</span>
        : <span className="font-mono text-sm font-semibold" style={{ color: Number(d.outstanding) > 0 ? 'var(--text-primary)' : '#16a34a' }}>{inr(d.outstanding)}</span>,
    },
    { header: 'Status', render: (d: Invoice) => <StatusBadge status={d.status} label={statusLabel(d)} /> },
  ] : listKey === 'notes' ? [
    number, customer, date,
    { header: 'Against', render: (d: Invoice) => d.sourceNumber
      ? <span className="font-mono text-xs">{d.sourceNumber}</span> : <span className="text-xs" style={{ color: 'var(--text-muted)' }}>—</span> },
    total('Amount'),
    {
      header: 'Left', className: 'text-right',
      render: (d: Invoice) => d.status === 'DRAFT' || d.status === 'CANCELLED'
        ? <span className="text-xs" style={{ color: 'var(--text-muted)' }}>—</span>
        : <span className="font-mono text-sm" title={d.invoiceType === 'CREDIT_NOTE' ? 'Credit not yet used or refunded' : 'Still to be paid'}>{inr(d.outstanding)}</span>,
    },
    { header: 'Status', render: (d: Invoice) => <StatusBadge status={d.status} label={statusLabel(d)} /> },
  ] : [
    number, customer, date,
    ...(listKey === 'challans' ? [] : [{ header: 'Valid until', render: (d: Invoice) => <span className="text-xs">{d.dueDate ? formatDate(d.dueDate) : '—'}</span> }]),
    total(listKey === 'challans' ? 'Value of the goods' : 'Amount'),
    { header: 'Status', render: (d: Invoice) => <ConvertibleStatus d={d} today={today} /> },
  ]

  const title = invoices ? ind.name('/invoicing', list.title) : list.title
  const filtered = !!(status || kind || search || branch)
  return (
    <div className="space-y-5" data-testid={`sales-list-${listKey}`}>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>{list.blurb}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {invoices && (
            <PermissionGate permission="INVOICE_EXPORT">
              <button className="btn-secondary h-9" onClick={exportCsv}><Download size={15} />Export CSV</button>
            </PermissionGate>
          )}
          {invoices && (
            <PermissionGate permission="FINANCE_CREATE">
              <Link href="/import?kind=customer-dues" className="btn-secondary h-9" title="Invoices from before you started, still unpaid">Import unpaid invoices</Link>
            </PermissionGate>
          )}
          <PermissionGate permission="INVOICE_CREATE">
            {list.makes.map((m, i) => (
              <Link key={m.type} href={m.type === 'TAX_INVOICE' ? '/invoicing/new' : `/invoicing/new?type=${m.type}`}
                className={i === 0 ? 'btn-primary h-9' : 'btn-secondary h-9'} data-testid={`new-${m.type}`}><Plus size={15} />{m.label}</Link>
            ))}
          </PermissionGate>
        </div>
      </div>

      <div className={`grid grid-cols-2 gap-3 ${invoices ? 'lg:grid-cols-6' : 'lg:grid-cols-4'}`}>
        {invoices ? (
          <div className="card col-span-2">
            <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>To be collected</p>
            <p className="font-serif text-3xl mt-1" style={{ color: 'var(--gold)' }}>{stats ? inr(stats.outstanding) : '—'}</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Balance due on issued invoices</p>
          </div>
        ) : (
          <div className="card col-span-2" data-testid="sales-list-total">
            <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{list.title}</p>
            <p className="font-serif text-3xl mt-1" style={{ color: 'var(--gold)' }}>{stats?.total ?? '—'}</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{stats?.cancelled ? `${stats.cancelled} cancelled` : 'In all'}</p>
          </div>
        )}
        {FIGURES[listKey].map(f => {
          const Icon = f.icon
          const active = status === f.status
          return (
            <button key={f.status} className="card text-left transition-all" onClick={() => { setStatus(active ? '' : f.status); setPage(0) }}
              style={{ borderColor: active ? f.color : 'var(--border)' }} aria-pressed={active} data-testid={`figure-${f.status}`}>
              <div className="flex items-center gap-2">
                <Icon size={15} style={{ color: f.color }} />
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{f.label}</span>
              </div>
              <p className="font-serif text-2xl mt-1" style={{ color: f.color }}>{f.value(stats)}</p>
            </button>
          )
        })}
      </div>

      {invoices && (
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-semibold">Invoiced each month</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Issued invoices and debit notes, less credit notes · last 6 months</p>
            </div>
            <p className="text-sm font-mono" style={{ color: 'var(--text-secondary)' }}>{stats ? inr(stats.totalRevenue) : ''}</p>
          </div>
          {hasMonthly ? (
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={monthly} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                <YAxis hide />
                <Tooltip formatter={(v: any) => inr(v)} cursor={{ fill: 'var(--bg-hover)' }}
                  contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="amount" fill="var(--gold)" radius={[4, 4, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>Nothing invoiced in the last six months yet.</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={v => { setSearch(v); setPage(0) }} placeholder={list.search} className="w-72" />
        {listKey === 'notes' && (
          <select className="input h-9 text-sm" style={{ maxWidth: 180 }} value={kind} onChange={e => { setKind(e.target.value); setPage(0) }} aria-label="Kind of note"
            data-testid="notes-kind">
            <option value="">Credit and debit notes</option>
            <option value="CREDIT_NOTE">Credit notes</option>
            <option value="DEBIT_NOTE">Debit notes</option>
          </select>
        )}
        <select className="input h-9 text-sm" style={{ maxWidth: 190 }} value={status} onChange={e => { setStatus(e.target.value); setPage(0) }} aria-label="Status">
          <option value="">Any status</option>
          {FIGURES[listKey].some(f => f.status === OPEN) && <option value={OPEN}>Not invoiced yet</option>}
          {list.statuses.map(k => <option key={k} value={k}>{listKey === 'challans' && k === 'SENT' ? 'Issued' : STATUS_LABEL[k] ?? k}</option>)}
        </select>
        {branches.many && (
          <select className="input h-9 text-sm" style={{ maxWidth: 190 }} value={branch} onChange={e => { setBranch(e.target.value); setPage(0) }}
                  aria-label="Branch" data-testid="invoices-branch">
            <option value="">Every branch</option>
            {branches.picks.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        {filtered && (
          <button className="btn-ghost h-9 text-sm" onClick={() => { setStatus(''); setKind(''); setSearch(''); setBranch(''); setPage(0) }}>Clear</button>
        )}
      </div>

      {isError ? (
        <LoadError error={error} what={list.title} onRetry={() => refetch()} />
      ) : (
        <DataTable columns={columns} data={data?.content ?? []} loading={isLoading} keyExtractor={d => d.id}
          onRowClick={d => router.push(`/invoicing/${d.id}`)}
          emptyMessage={`No ${list.title.toLowerCase()} match these filters.`}
          empty={filtered ? undefined : (
            <EmptyState compact icon={FileText} title={list.empty.title} description={list.empty.description}
              action={can('INVOICE_CREATE') ? { label: list.empty.action, href: list.makes[0].type === 'TAX_INVOICE' ? '/invoicing/new' : `/invoicing/new?type=${list.makes[0].type}` } : undefined}
              secondary={invoices && can('FINANCE_CREATE') ? { label: 'Bring in unpaid invoices from before', href: '/import?kind=customer-dues' } : undefined} />
          )} />
      )}
      {data && data.totalPages > 1 && (
        <Pagination currentPage={data.currentPage} totalPages={data.totalPages} onPageChange={setPage} totalElements={data.totalElements} pageSize={20} />
      )}
    </div>
  )
}

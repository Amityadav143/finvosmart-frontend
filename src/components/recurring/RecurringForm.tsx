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

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { CalendarClock, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import { api } from '@/lib/api/client'
import { crmApi } from '@/lib/api/crm'
import { recurringApi } from '@/lib/api/recurring'
import { ItemPicker } from '@/components/inventory/ItemPicker'
import { SaveAsItem, savable, useCanAddItems } from '@/components/inventory/SaveAsItem'
import { CustomerPicker, LineDescription, Notice } from '@/components/invoicing/InvoiceForm'
import { WorkLinkFields, type WorkLink } from '@/components/projects/WorkLinkFields'
import { computeInvoice, roundRupee } from '@/lib/invoiceMath'
import { checkGstin } from '@/lib/gstin'
import { GST_RATE_OPTIONS, PLACES_OF_SUPPLY, inr, stateName, todayIST } from '@/lib/money'
import { FREQUENCIES, MODES, TOKENS, dayLabel, everyLabel, fill, firstDays, perMonth, periodEnd } from '@/lib/recurring'
import { useSubscription } from '@/lib/hooks/useSubscription'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { apiError } from '@/lib/utils'
import type { Customer, InventoryItem } from '@/types'
import type { RecurringDetail, RecurringFrequency, RecurringInput, RecurringInvoice, RecurringMode } from '@/types/recurring'
import { DocumentNumberField, choiceProblem, emptyChoice, numberBody, type NumberChoice } from '@/components/numbering/DocumentNumberField'

interface CompanyInfo { gstin?: string; state?: string }

interface Line {
  key: string; itemId?: string | null; description: string; hsnSacCode: string; quantity: string; unit: string
  unitPrice: string; discountPct: string; gstRate: string
  /** the description apart from the item's name (undefined: none, the box closed) */
  longDescription?: string
}

const TERMS = [
  { value: 'Due on receipt', label: 'Due on receipt' }, { value: 'Net 7', label: '7 days' }, { value: 'Net 15', label: '15 days' },
  { value: 'Net 30', label: '30 days' }, { value: 'Net 45', label: '45 days' }, { value: 'Net 60', label: '60 days' },
]
const REFS: { key: 'customerPoNumber' | 'workOrderNumber' | 'contractNumber' | 'additionalReference'; label: string; placeholder: string }[] = [
  { key: 'customerPoNumber', label: 'Customer PO no.', placeholder: 'PO/2026/001' },
  { key: 'workOrderNumber', label: 'Work order no.', placeholder: 'WO-2026-0045' },
  { key: 'contractNumber', label: 'Contract no.', placeholder: 'AMC/2026/07' },
  { key: 'additionalReference', label: 'Other reference', placeholder: '' },
]

let seq = 0
const newLine = (): Line => ({ key: `r${++seq}`, description: '', hsnSacCode: '', quantity: '1', unit: '', unitPrice: '', discountPct: '', gstRate: '18' })
const toLine = (l: RecurringInvoice['lineItems'][number]): Line => ({
  key: `r${++seq}`, itemId: l.itemId ?? undefined, description: l.description ?? '', longDescription: l.longDescription || undefined,
  hsnSacCode: l.hsnSacCode ?? '', quantity: String(l.quantity ?? 1),
  unit: l.unit ?? '', unitPrice: l.unitPrice == null ? '' : String(l.unitPrice), discountPct: l.discountPct && Number(l.discountPct) > 0 ? String(l.discountPct) : '',
  gstRate: String(l.gstRate ?? 18),
})
const stateCode = (gstin?: string | null, state?: string | null) => {
  if (gstin && checkGstin(gstin).valid) return gstin.slice(0, 2)
  const s = (state ?? '').trim().toLowerCase()
  return PLACES_OF_SUPPLY.find(p => p.name.toLowerCase() === s || p.code === s)?.code ?? ''
}

/** What a new schedule starts from: an invoice repeated, a schedule copied, or nothing. */
export interface RecurringStart {
  title?: string; customer?: Partial<Customer> | null; frequency?: RecurringFrequency; every?: number; startDate?: string
  endDate?: string | null; maxInvoices?: number | null; mode?: RecurringMode; emailTo?: string | null; invoice?: Partial<RecurringInvoice>
}

/**
 * A recurring schedule: the invoice it raises (customer, lines, terms and notes — its dates are each invoice's own),
 * how often from which day until when, and what each invoice becomes. Editing one whose invoice days have begun keeps
 * how often, the first day and the customer (the days done hang on them).
 */
export function RecurringForm({ schedule, start }: { schedule?: RecurringDetail; start?: RecurringStart | null }) {
  const router = useRouter()
  const qc = useQueryClient()
  const editing = !!schedule
  const fixed = !!schedule?.timingFixed
  const today = todayIST()
  const { canAny } = usePermissions()
  const canSend = canAny('INVOICE_SEND')
  const sub = useSubscription()
  const { data: company } = useQuery<CompanyInfo>({ queryKey: ['company'], queryFn: () => api.get('/admin/company').then(r => r.data.data) })

  const from = schedule ? { ...schedule, customer: { id: schedule.customerId, name: schedule.customerName, email: schedule.customerEmail ?? undefined } } : null
  const inv: Partial<RecurringInvoice> = schedule?.invoice ?? start?.invoice ?? {}
  const [title, setTitle] = useState(from?.title ?? start?.title ?? '')
  const [customer, setCustomer] = useState<Partial<Customer> | null>(from?.customer ?? start?.customer ?? null)
  const [frequency, setFrequency] = useState<RecurringFrequency>(from?.frequency ?? start?.frequency ?? 'MONTHLY')
  const [every, setEvery] = useState(String(from?.every ?? start?.every ?? 1))
  const [startDate, setStartDate] = useState(from?.startDate ?? start?.startDate ?? today)
  const [endKind, setEndKind] = useState<'never' | 'date' | 'count'>(() => (from?.endDate ?? start?.endDate) ? 'date' : (from?.maxInvoices ?? start?.maxInvoices) ? 'count' : 'never')
  const [endDate, setEndDate] = useState(from?.endDate ?? start?.endDate ?? '')
  const [maxInvoices, setMaxInvoices] = useState(String(from?.maxInvoices ?? start?.maxInvoices ?? 12))
  const [mode, setMode] = useState<RecurringMode>(from?.mode ?? start?.mode ?? 'DRAFT')
  const [emailTo, setEmailTo] = useState(from?.emailTo ?? start?.emailTo ?? '')
  const [lines, setLines] = useState<Line[]>(() => inv.lineItems?.length ? inv.lineItems.map(toLine) : [newLine()])
  const [pos, setPos] = useState(inv.placeOfSupply ?? '')
  const [reverseCharge, setReverseCharge] = useState(!!inv.reverseCharge)
  const [terms, setTerms] = useState(inv.paymentTerms ?? '')
  const [notes, setNotes] = useState(inv.notes ?? '')
  const [termsText, setTermsText] = useState(inv.terms ?? '')
  const [discount, setDiscount] = useState(inv.discountAmount && Number(inv.discountAmount) > 0 ? String(inv.discountAmount) : '')
  const [roundOff, setRoundOff] = useState(inv.roundOff !== false)
  const [refs, setRefs] = useState<Record<string, string>>(() => Object.fromEntries(REFS.map(r => [r.key, inv[r.key] ?? ''])))
  // the schedule's own number (a new one), and the series its invoices are numbered from
  const [num, setNum] = useState<NumberChoice>(emptyChoice())
  const [invoiceSeries, setInvoiceSeries] = useState<string | null>(inv.seriesId ?? null)
  const [showRefs, setShowRefs] = useState(REFS.some(r => !!inv[r.key]))
  const [work, setWork] = useState<WorkLink>({ projectId: inv.projectId ?? null, milestoneId: null, contractId: inv.contractId ?? null })
  const [showWords, setShowWords] = useState(false)

  // the customer's own details (email, GSTIN, state, terms) — the picker gives them; a schedule being edited reads them
  const { data: full } = useQuery({ queryKey: ['customer', customer?.id], queryFn: () => crmApi.customers.get(customer!.id!), enabled: !!customer?.id, staleTime: 60_000 })
  const cust = full ?? customer

  const seller = stateCode(company?.gstin, company?.state)
  const placeCode = pos || stateCode(cust?.gstin, cust?.state) || seller
  const interState = !!seller && !!placeCode && seller !== placeCode
  const n = Math.max(1, Math.min(12, Number(every) || 1))
  const end = endKind === 'date' ? endDate || null : null
  const max = endKind === 'count' ? Number(maxInvoices) || null : null

  const filled = lines.filter(l => l.description.trim() || l.unitPrice !== '')
  const totals = useMemo(() => {
    const some = lines.filter(l => l.description.trim() || l.unitPrice !== '')
    try {
      if (some.length === 0) return { error: null as string | null, value: null }
      return { error: null, value: computeInvoice(some.map(l => ({ quantity: l.quantity, rate: l.unitPrice === '' ? '0' : l.unitPrice, discountPct: l.discountPct || null,
        gstRate: l.gstRate })), interState, discount || null, roundOff) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e), value: null }
    }
  }, [lines, interState, discount, roundOff])
  const total = totals.value ? Number(reverseCharge ? (roundOff ? roundRupee(totals.value.taxable) : totals.value.taxable) : totals.value.total) : 0

  // the first invoice days, and how the first one's words read
  const days = firstDays(startDate, frequency, n, 4, end, max)
  const first = editing && schedule?.nextDate ? schedule.nextDate : days[0]
  const firstIndex = editing ? schedule!.nextIndex : 0
  const firstEnd = startDate ? periodEnd(startDate, frequency, n, firstIndex) : ''
  const tokened = lines.some(l => l.description.includes('{') || !!l.longDescription?.includes('{')) || notes.includes('{')
  // a first day past the 28th: the months it falls short in, on their last day
  const short = frequency !== 'WEEKLY' && Number(startDate.slice(8, 10)) > 28
    ? firstDays(startDate, frequency, n, 12, end, max).find(d => d.slice(8) !== startDate.slice(8)) : undefined
  const startChanged = !editing || startDate !== schedule!.startDate

  const setLine = (key: string, patch: Partial<Line>) => setLines(ls => ls.map(l => (l.key === key ? { ...l, ...patch } : l)))
  const canAddItems = useCanAddItems()
  /** An item from the list on a line (picked, or just saved from it; one saved without a price keeps the line's rate). */
  const pickItem = (l: Line, it: InventoryItem, saved = false) => setLine(l.key, { itemId: it.id, description: it.itemName, hsnSacCode: it.hsnSacCode ?? '',
    unit: it.unit ?? '', unitPrice: it.sellingPrice != null ? String(it.sellingPrice) : saved ? l.unitPrice : '', gstRate: String(it.gstRate ?? 18),
    ...(!l.longDescription?.trim() && it.description?.trim() ? { longDescription: it.description.trim() } : {}) })

  const problems: string[] = []
  if (!title.trim()) problems.push('Name the schedule')
  if (!customer?.id) problems.push('Choose the customer')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) problems.push("Enter the first invoice's date")
  else if (startChanged && startDate < today) problems.push("The first invoice's date can't be in the past")
  if (!(Number(every) >= 1 && Number(every) <= 12)) problems.push('Repeat every 1 to 12')
  if (endKind === 'date' && (!endDate || endDate < startDate)) problems.push('The end date must be on or after the first invoice')
  if (endKind === 'count' && !(Number(maxInvoices) >= 1 && Number(maxInvoices) <= 600)) problems.push('End after 1 to 600 invoices')
  if (!lines.some(l => l.description.trim())) problems.push('Add at least one line')
  if (lines.some(l => l.description.trim() && (l.unitPrice === '' || !(Number(l.quantity) > 0)))) problems.push('Every line needs a quantity and a rate')
  if (totals.error) problems.push(totals.error)
  if (mode === 'SEND' && !emailTo.trim() && customer?.id && full && !full.email) problems.push(`${customer.name} has no email address — enter one to email the invoices to`)
  if (mode === 'SEND' && emailTo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTo.trim())) problems.push('Enter a valid email address')
  const numBad = !editing ? choiceProblem(num, 'RECURRING_INVOICE') : null
  if (numBad) problems.push(numBad)

  const save = useMutation({
    mutationFn: async () => {
      const body: RecurringInput = {
        title: title.trim(), frequency, every: n, startDate, endDate: end, maxInvoices: max, mode, emailTo: mode === 'SEND' ? emailTo.trim() || null : null,
        invoice: {
          invoiceType: 'TAX_INVOICE', customerId: customer!.id!, placeOfSupply: pos || null, reverseCharge,
          lineItems: lines.filter(l => l.description.trim()).map(l => ({
            itemId: l.itemId || null, description: l.description.trim(), hsnSacCode: l.hsnSacCode || null, quantity: l.quantity,
            longDescription: l.longDescription?.trim() ? l.longDescription.replace(/\s+$/, '') : null,
            unit: l.unit || null, unitPrice: l.unitPrice === '' ? 0 : l.unitPrice, discountPct: l.discountPct || 0, gstRate: l.gstRate,
          })),
          // empty notes or terms: the company's usual ones on each invoice
          paymentTerms: terms || null, notes: notes.trim() ? notes : null, terms: termsText.trim() ? termsText : null,
          discountAmount: discount || null, roundOff,
          ...Object.fromEntries(REFS.map(r => [r.key, refs[r.key]?.trim() || null])),
          projectId: work.projectId, contractId: work.contractId, seriesId: invoiceSeries,
        },
        ...(!editing ? numberBody(num) : {}),
      }
      return editing ? recurringApi.update(schedule!.id, body) : recurringApi.create(body)
    },
    onSuccess: d => {
      qc.invalidateQueries({ queryKey: ['recurring'] })
      qc.invalidateQueries({ queryKey: ['recurring-counts'] })
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.setQueryData(['recurring-one', d.id], d)
      const made = d.runs.filter(r => r.invoiceNumber && (!schedule || !schedule.runs.some(x => x.id === r.id && x.outcome === r.outcome)))
      toast.success(editing ? 'Schedule saved' : `Schedule ${d.scheduleNumber} saved`)
      if (made.length) toast.success(made.length === 1 ? `Invoice ${made[0].invoiceNumber} raised for today` : `${made.length} invoices raised`)
      if (d.lastError) toast.error(`Its invoice for today couldn't be made: ${d.lastError}`, { duration: 8000 })
      router.push(`/subscriptions/${d.id}`)
    },
    onError: e => toast.error(apiError(e, 'The schedule could not be saved')),
  })

  return (
    <div className="space-y-5" data-testid="recurring-form">
      {/* ── the schedule ─────────────────────────────────────────────────── */}
      <div className="card space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="label label-required" htmlFor="ri-title">Name</label>
            <input id="ri-title" className="input h-10" value={title} maxLength={200} placeholder="Monthly retainer — Nimbus Labs"
              onChange={e => setTitle(e.target.value)} data-testid="ri-title" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
              {!editing && <DocumentNumberField id="ri-number" label="Schedule number" type="RECURRING_INVOICE" value={num} onChange={setNum} />}
              <DocumentNumberField id="ri-invoice-series" label="Number its invoices from" type="TAX_INVOICE" pickOnly
                value={{ seriesId: invoiceSeries, number: '' }} onChange={v => setInvoiceSeries(v.seriesId)} />
            </div>
          </div>
          <div>
            {fixed ? (
              <div className="rounded-xl px-3 py-2.5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Bill to</p>
                <p className="font-semibold">{customer?.name}</p>
              </div>
            ) : (
              <CustomerPicker value={customer} onChange={c => { setCustomer(c); setPos(''); if (c?.paymentTerms && !editing) setTerms(c.paymentTerms) }} />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <span className="label">Repeat every</span>
            <div className="flex gap-2">
              <input className="input h-10 w-16 text-right" inputMode="numeric" value={every} disabled={fixed} aria-label="How many"
                onChange={e => setEvery(e.target.value.replace(/\D/g, '').slice(0, 2))} data-testid="ri-every" />
              <select className="input h-10 flex-1" value={frequency} disabled={fixed} aria-label="Week, month, quarter, six months or year"
                onChange={e => setFrequency(e.target.value as RecurringFrequency)} data-testid="ri-frequency">
                {FREQUENCIES.map(f => <option key={f.value} value={f.value}>{n === 1 ? f.label : f.many[0].toUpperCase() + f.many.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label label-required" htmlFor="ri-start">First invoice on</label>
            <input id="ri-start" className="input h-10" type="date" value={startDate} min={startChanged ? today : undefined} disabled={fixed}
              onChange={e => setStartDate(e.target.value)} data-testid="ri-start" />
          </div>
          <div className="md:col-span-2">
            <span className="label">Ends</span>
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="When the schedule ends">
              {([['never', 'When stopped'], ['date', 'On a date'], ['count', 'After']] as const).map(([k, label]) => (
                <label key={k} className="flex items-center gap-1.5 text-sm cursor-pointer px-2.5 h-10 rounded-lg"
                  style={{ border: `1px solid ${endKind === k ? 'var(--gold)' : 'var(--border)'}`, background: endKind === k ? 'var(--gold-muted)' : undefined }}>
                  <input type="radio" name="ri-end" checked={endKind === k} onChange={() => setEndKind(k)} data-testid={`ri-end-${k}`} />{label}
                </label>
              ))}
              {endKind === 'date' && <input className="input h-10 w-40" type="date" value={endDate} min={startDate} aria-label="Last day"
                onChange={e => setEndDate(e.target.value)} data-testid="ri-end-date" />}
              {endKind === 'count' && <span className="flex items-center gap-1.5 text-sm"><input className="input h-10 w-20 text-right" inputMode="numeric"
                value={maxInvoices} aria-label="Number of invoices" onChange={e => setMaxInvoices(e.target.value.replace(/\D/g, '').slice(0, 3))} data-testid="ri-max" />invoices</span>}
            </div>
          </div>
        </div>
        {fixed && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Invoice days of this schedule have passed, so how often, the first day and the customer stay as they are. To change them, stop it and copy it to a new schedule.</p>}

        <div className="rounded-xl px-3 py-2.5 text-sm flex items-start gap-2" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }} data-testid="ri-days">
          <CalendarClock size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--gold)' }} aria-hidden />
          <div>
            <p><b>{everyLabel(frequency, n)}</b>{days.length ? <> — {editing && schedule?.nextDate ? 'next' : 'first'} invoice{editing ? '' : 's'}: {(editing && schedule?.nextDate
              ? [schedule.nextDate, ...schedule.upcoming.slice(1, 3)] : days.slice(0, 3)).map(dayLabel).join(', ')}{days.length > 3 || (editing && (schedule?.upcoming.length ?? 0) > 3) ? ' …' : ''}</> : null}</p>
            {!editing && startDate === today && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>The first invoice is dated today, so it is made as soon as you save.</p>}
            {!editing && startDate > today && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Each invoice is made early in the morning of its day (India time).</p>}
            {short && <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>In a shorter month it is on the month’s last day — {dayLabel(short)}.</p>}
          </div>
        </div>

        <fieldset>
          <legend className="label">Each invoice</legend>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2" role="radiogroup">
            {MODES.map(m => {
              const off = m.value === 'SEND' && !canSend
              return (
                <label key={m.value} className={`rounded-xl px-3 py-2.5 text-sm ${off ? 'opacity-60' : 'cursor-pointer'}`} data-testid={`ri-mode-${m.value.toLowerCase()}`}
                  style={{ border: `1px solid ${mode === m.value ? 'var(--gold)' : 'var(--border)'}`, background: mode === m.value ? 'var(--gold-muted)' : undefined }}>
                  <span className="flex items-center gap-2 font-medium"><input type="radio" name="ri-mode" checked={mode === m.value} disabled={off}
                    onChange={() => setMode(m.value)} />{m.label}</span>
                  <span className="block text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{off ? 'Needs the right to send invoices.' : m.help}</span>
                </label>
              )
            })}
          </div>
          {mode === 'SEND' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
              <div>
                <label className="label" htmlFor="ri-email">Email to</label>
                <input id="ri-email" className="input h-10" type="email" value={emailTo} maxLength={255} placeholder={full?.email ?? 'accounts@customer.com'}
                  onChange={e => setEmailTo(e.target.value)} data-testid="ri-email" />
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{full?.email ? `Left empty: ${full.email}, the customer's address.` : 'The customer has no email address on file.'}</p>
              </div>
              {sub.data && sub.data.documentsAllowed === false && (
                <Notice tone="amber">On the free trial invoices are issued but not emailed — emailing to customers starts with a plan. <Link href="/settings/subscription" className="underline">See the plans</Link></Notice>
              )}
            </div>
          )}
          {mode !== 'DRAFT' && totals.value && Number(totals.value.tax) > 0 && company && !company.gstin && (
            <div className="mt-3"><Notice tone="amber">Your company has no GSTIN yet, so invoices that charge GST can’t be issued. Add it in <Link href="/settings/company" className="underline">Settings → Company</Link>, or keep each invoice as a draft.</Notice></div>
          )}
        </fieldset>
      </div>

      {/* ── the invoice ──────────────────────────────────────────────────── */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="font-semibold">The invoice</h3>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>A tax invoice to {customer?.name ?? 'the customer'}, as their details stand on each day · rates exclude GST</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          <div>
            <label className="label" htmlFor="ri-pos">Place of supply</label>
            <select id="ri-pos" className="input h-10" value={pos} onChange={e => setPos(e.target.value)}>
              <option value="">{placeCode ? `${stateName(placeCode)} (${placeCode}) — from the customer` : 'From the customer'}</option>
              {PLACES_OF_SUPPLY.map(p => <option key={p.code} value={p.code}>{p.name} ({p.code})</option>)}
            </select>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{!seller ? 'Add your GSTIN or state in Settings → Company to work out the tax type.' : interState ? 'Inter-state supply: IGST' : 'Within the state: CGST + SGST'}</p>
          </div>
          <div>
            <label className="label" htmlFor="ri-terms">Payment terms</label>
            <select id="ri-terms" className="input h-10" value={TERMS.some(t => t.value === terms) ? terms : terms ? '__custom' : ''} onChange={e => setTerms(e.target.value === '__custom' ? terms : e.target.value)}>
              <option value="">The customer’s (or yours)</option>
              {TERMS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              {terms && !TERMS.some(t => t.value === terms) && <option value="__custom">{terms}</option>}
            </select>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Each invoice is due this long after its own date.</p>
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={reverseCharge} onChange={e => setReverseCharge(e.target.checked)} />Tax payable on reverse charge
            </label>
          </div>
        </div>

        <div className="space-y-3">
          {lines.map((l, i) => {
            const r = totals.value?.lines[filled.indexOf(l)]
            return (
              <div key={l.key} data-testid="ri-line" className="grid grid-cols-12 gap-2 items-start pb-3 xl:grid-cols-[minmax(12rem,1fr)_6.5rem_5.5rem_5rem_7.5rem_5rem_6rem_minmax(8rem,auto)_2.5rem]" style={{ borderBottom: '1px solid var(--border)' }}>
                <div className="col-span-12 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Item name</label>
                  <ItemPicker value={l.description} price="selling" placeholder="Retainer for {month}" label={`Line ${i + 1} item name`}
                    onChange={v => setLine(l.key, { description: v })} onPick={it => pickItem(l, it)} />
                  {!l.itemId && canAddItems && savable(l.description) && (
                    <SaveAsItem n={i + 1} side="sale" onSaved={it => pickItem(l, it, true)}
                      draft={{ name: l.description, description: l.longDescription, hsnSacCode: l.hsnSacCode, unit: l.unit, gstRate: l.gstRate, price: l.unitPrice }} />
                  )}
                  {first && l.description.includes('{') && (
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }} data-testid="ri-line-preview">On {dayLabel(first)}: “{fill(l.description, first, firstEnd)}”</p>
                  )}
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>HSN/SAC</label>
                  <input className="input h-10 font-mono" value={l.hsnSacCode} maxLength={8} inputMode="numeric" onChange={e => setLine(l.key, { hsnSacCode: e.target.value.replace(/\D/g, '') })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Qty</label>
                  <input className="input h-10 text-right" value={l.quantity} inputMode="decimal" onChange={e => setLine(l.key, { quantity: e.target.value })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Unit</label>
                  <input className="input h-10" value={l.unit} placeholder="month" maxLength={20} onChange={e => setLine(l.key, { unit: e.target.value })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Rate (₹)</label>
                  <input className="input h-10 text-right" value={l.unitPrice} inputMode="decimal" placeholder="0.00" onChange={e => setLine(l.key, { unitPrice: e.target.value })} data-testid="ri-rate" />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Disc %</label>
                  <input className="input h-10 text-right" value={l.discountPct} inputMode="decimal" placeholder="0" onChange={e => setLine(l.key, { discountPct: e.target.value })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>GST</label>
                  <select className="input h-10" value={l.gstRate} onChange={e => setLine(l.key, { gstRate: e.target.value })}>
                    {GST_RATE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.value}%</option>)}
                    {!GST_RATE_OPTIONS.some(o => o.value === l.gstRate) && <option value={l.gstRate}>{l.gstRate}%</option>}
                  </select>
                </div>
                <div className="col-span-9 sm:col-span-4 xl:col-span-1 text-right min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Amount</label>
                  <p className="font-mono text-sm h-10 flex items-center justify-end whitespace-nowrap tabular-nums">{r ? inr(r.total) : '—'}</p>
                </div>
                <div className="col-span-3 sm:col-span-2 xl:col-span-1 flex flex-col items-end">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'} aria-hidden>&nbsp;</label>
                  <button type="button" className="btn-icon w-9 h-10" aria-label="Remove line" disabled={lines.length === 1}
                    onClick={() => setLines(ls => ls.filter(x => x.key !== l.key))}><Trash2 size={14} /></button>
                </div>
                {/* the description apart from the name: the whole width of the line, under it */}
                <div className="col-span-12 xl:col-span-full -mt-1 min-w-0">
                  <LineDescription id={`ri-about-${l.key}`} n={i + 1} value={l.longDescription} onChange={v => setLine(l.key, { longDescription: v })} />
                  {first && l.longDescription?.includes('{') && (
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }} data-testid="ri-about-preview">On {dayLabel(first)}: “{fill(l.longDescription, first, firstEnd)}”</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-3">
          <button type="button" className="btn-secondary h-9" onClick={() => setLines(ls => [...ls, newLine()])}><Plus size={14} />Add line</button>
          <button type="button" className="text-xs underline" style={{ color: 'var(--text-muted)' }} onClick={() => setShowWords(v => !v)} aria-expanded={showWords} data-testid="ri-words-toggle">
            Words filled in on each invoice — {'{month}'}, {'{period}'}…</button>
        </div>
        {showWords && (
          <div className="mt-2 rounded-xl px-3 py-2.5 text-xs space-y-1" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }} data-testid="ri-words">
            <p>Type these in a line or the notes and each invoice says it for its own day:</p>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-0.5">
              {TOKENS.map(t => <li key={t.token}><code className="font-mono">{t.token}</code> — {t.what}</li>)}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="ri-notes">Notes (printed on each invoice)</label>
              <textarea id="ri-notes" className="input" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Left empty: your usual invoice notes" />
              {first && notes.includes('{') && <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>On {dayLabel(first)}: “{fill(notes, first, firstEnd)}”</p>}
            </div>
            <div>
              <label className="label" htmlFor="ri-tc">Terms and conditions</label>
              <textarea id="ri-tc" className="input" rows={2} value={termsText} onChange={e => setTermsText(e.target.value)} placeholder="Left empty: your usual terms" />
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm" style={{ color: 'var(--text-secondary)' }} htmlFor="ri-discount">Discount on the whole invoice (₹)</label>
              <input id="ri-discount" className="input h-9 w-36 text-right" value={discount} inputMode="decimal" placeholder="0.00" onChange={e => setDiscount(e.target.value)} />
            </div>
            {totals.value && (
              <>
                <Row label="Taxable value" value={inr(totals.value.taxable)} />
                {interState ? <Row label="IGST" value={inr(totals.value.igst)} /> : <><Row label="CGST" value={inr(totals.value.cgst)} /><Row label="SGST" value={inr(totals.value.sgst)} /></>}
                {reverseCharge && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Reverse charge: the customer pays this GST to the government — shown, not added to the total.</p>}
                <label className="flex items-center gap-2 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={roundOff} onChange={e => setRoundOff(e.target.checked)} /> Round off to the rupee
                </label>
                <div className="flex items-center justify-between pt-2 mt-1" style={{ borderTop: '1px solid var(--border)' }}>
                  <span className="font-semibold">Each invoice</span>
                  <span className="font-serif text-2xl" data-testid="ri-total">{inr(total)}</span>
                </div>
                {frequency !== 'MONTHLY' || n !== 1 ? <p className="text-xs text-right" style={{ color: 'var(--text-muted)' }}>About {inr(perMonth(total, frequency, n))} a month</p> : null}
              </>
            )}
            {totals.error && <p className="text-sm" style={{ color: '#dc2626' }}>{totals.error}</p>}
          </div>
        </div>
      </div>

      <WorkLinkFields side="invoice" partyId={customer?.id} value={work} onChange={setWork} milestones={false} />

      <div className="card">
        <button type="button" className="w-full flex items-center justify-between" onClick={() => setShowRefs(v => !v)} aria-expanded={showRefs}>
          <span className="font-semibold text-sm">Reference numbers <span className="font-normal" style={{ color: 'var(--text-muted)' }}>— the customer’s PO, work order, contract…</span></span>
          {showRefs ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {showRefs && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-3">
            {REFS.map(r => (
              <div key={r.key}>
                <label className="label" htmlFor={`ri-${r.key}`}>{r.label}</label>
                <input id={`ri-${r.key}`} className="input h-9 text-sm" value={refs[r.key] ?? ''} placeholder={r.placeholder} maxLength={100}
                  onChange={e => setRefs(x => ({ ...x, [r.key]: e.target.value }))} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="sticky bottom-0 z-20 -mx-5 md:-mx-6 -mb-5 md:-mb-6 px-5 md:px-6 py-3 flex items-center justify-between gap-3 flex-wrap"
        style={{ background: 'var(--bg-elevated)', borderTop: '1px solid var(--border)' }}>
        <p className="text-sm" style={{ color: problems.length ? '#d97706' : 'var(--text-muted)' }} data-testid="ri-status">
          {problems.length ? problems[0] : totals.value ? `${everyLabel(frequency, n)}, ${inr(total)} each${tokened && first ? ` · first on ${dayLabel(first)}` : ''}` : ''}
        </p>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-secondary h-10" onClick={() => router.back()}>Cancel</button>
          <button type="button" className="btn-primary h-10" onClick={() => save.mutate()} disabled={problems.length !== 0 || save.isPending} data-testid="ri-save">
            {save.isPending ? 'Saving…' : editing ? 'Save schedule' : startDate === today ? 'Save and raise the first invoice' : 'Save schedule'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  )
}

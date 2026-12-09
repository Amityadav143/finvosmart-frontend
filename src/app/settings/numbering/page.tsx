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
 * Settings → Document numbering (invoicing/service/DocumentNumberService, calc/NumberingRules): how each kind of
 * document is numbered — prefix, year, separator, digits, starting again each year — and the number its next document
 * gets, to carry on from earlier software or keep the serial numbers in order. Purchase orders too (unless purchasing
 * is switched off for the business), with the calendar year if wanted. The number shown is worked out with the server's
 * own rules (lib/numbering) as the settings change; the server checks them again on saving.
 */
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Hash, Pencil, Save, X } from 'lucide-react'
import { numberingApi, type SeriesView } from '@/lib/api/numbering'
import { formatNumber, gst, MAX_SEQUENCE, PURCHASE_ORDER, seriesProblem, yearly, type Series } from '@/lib/numbering'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useIndustry } from '@/lib/hooks/useIndustry'
import { LoadError } from '@/components/ui/LoadError'
import { apiError } from '@/lib/utils'

const YEARS: [Series['yearStyle'], string][] = [['SHORT', '26-27'], ['LONG', '2026-27'], ['COMPACT', '2627'], ['NONE', 'No year']]
/** Purchase orders can also carry the calendar year, as they always have (PO-2026-00001). */
const ORDER_YEARS: [Series['yearStyle'], string][] = [['CALENDAR', '2026 (calendar year)'], ...YEARS]
/** The year a series' next number is written with: the calendar year, or the financial year. */
const yearOf = (style: string, v: SeriesView) => (style === 'CALENDAR' ? v.calendarYear : v.financialYear)
const SEPARATORS: [Series['separator'], string][] = [['/', '/ (slash)'], ['-', '- (hyphen)'], ['', 'None']]

export default function NumberingPage() {
  const { can } = usePermissions()
  const industry = useIndustry()
  const canEdit = can('SETTINGS_COMPANY')
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['document-series'], queryFn: numberingApi.list })
  const [editing, setEditing] = useState<string | null>(null)
  // purchase orders only where purchasing is switched on for the business
  const shown = (data ?? []).filter(v => v.type !== PURCHASE_ORDER || industry.visible('/procurement/orders'))

  return (
    <div className="space-y-5" data-testid="numbering-page">
      <div>
        <h1 className="page-title flex items-center gap-2"><Hash size={22} style={{ color: 'var(--gold)' }} /> Document numbering</h1>
        <p className="page-subtitle">
          How your invoices, quotations, notes, challans and purchase orders are numbered — carry on from your earlier software, or use your own style.
          GST asks for a number of up to 16 characters (letters, digits, “/” and “-”), consecutive and used once in the financial year;
          purchase orders aren&apos;t GST documents, so theirs can have up to 30 and the calendar year.
        </p>
      </div>

      {isLoading && <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading your numbering…</div>}
      {isError && <LoadError error={error} what="Your numbering" onRetry={() => refetch()} />}

      {data && (
        <div className="space-y-3">
          {shown.map(v => (
            <SeriesCard key={v.type} view={v} canEdit={canEdit} open={editing === v.type}
              onOpen={() => setEditing(v.type)} onClose={() => setEditing(null)} />
          ))}
        </div>
      )}

      <div className="card text-xs space-y-1.5" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
        <p>Numbers already used are skipped, so no two documents ever share one. Changing the style changes new documents only.</p>
        <p>
          A document can also have a number typed for it when you make it. To correct the number of one already issued, open it and use
          <strong> Change number</strong> — the reason is kept in the <Link href="/settings/audit-log" className="underline">audit log</Link>.
        </p>
      </div>
    </div>
  )
}

function SeriesCard({ view, canEdit, open, onOpen, onClose }: {
  view: SeriesView; canEdit: boolean; open: boolean; onOpen: () => void; onClose: () => void
}) {
  return (
    <div className="card space-y-3" data-testid={`numbering-${view.type}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{view.label}</p>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Next: <span className="font-mono font-semibold" data-testid="numbering-next">{view.nextPreview ?? '—'}</span>
            <span className="text-xs ml-2" style={{ color: 'var(--text-muted)' }}>
              {!yearly(view) ? 'running on across years'
                : view.yearStyle === 'CALENDAR' ? `from 1 each calendar year (${view.calendarYear})` : `from 1 each financial year (${view.financialYear})`}
              {view.custom ? '' : ' · the standard numbering'}
            </span>
          </p>
        </div>
        {canEdit && !open && (
          <button className="btn-secondary h-9 text-sm" onClick={onOpen} data-testid={`numbering-edit-${view.type}`}>
            <Pencil size={14} /> Change
          </button>
        )}
      </div>
      {open && <SeriesForm view={view} onClose={onClose} />}
    </div>
  )
}

function SeriesForm({ view, onClose }: { view: SeriesView; onClose: () => void }) {
  const qc = useQueryClient()
  const [s, setS] = useState<Series>({
    type: view.type, prefix: view.prefix, yearStyle: view.yearStyle, yearPosition: view.yearPosition,
    separator: view.separator, digits: view.digits, restartYearly: view.restartYearly,
  })
  const [next, setNext] = useState(String(view.nextNumber))
  const set = <K extends keyof Series>(k: K, v: Series[K]) => setS(x => ({ ...x, [k]: v }))
  const nextNo = Number(next)
  const nextBad = !/^\d+$/.test(next.trim()) || nextNo < 1 || nextNo > MAX_SEQUENCE
  const problem = seriesProblem(s) ?? (nextBad ? `The next number is a whole number from 1 to ${MAX_SEQUENCE.toLocaleString('en-IN')}.` : null)
  const y = yearOf(s.yearStyle, view)
  const samples = useMemo(() => nextBad ? [] : [formatNumber(s, y, nextNo), formatNumber(s, y, nextNo + 1)], [s, nextNo, nextBad, y])

  const save = useMutation({
    mutationFn: () => numberingApi.save(view.type, {
      prefix: s.prefix.trim(), yearStyle: s.yearStyle, yearPosition: s.yearPosition, separator: s.separator, digits: s.digits,
      restartYearly: s.yearStyle === 'NONE' ? false : s.restartYearly,
      nextNumber: nextNo === view.nextNumber ? null : nextNo,
    }),
    onSuccess: v => {
      qc.setQueryData<SeriesView[]>(['document-series'], list => list?.map(x => (x.type === v.type ? v : x)))
      toast.success(`${v.label}: the next is ${v.nextPreview ?? 'set'}`)
      onClose()
    },
    onError: (e: any) => toast.error(apiError(e, 'The numbering could not be saved')),
  })

  const noYear = s.yearStyle === 'NONE', order = !gst(view.type), calendar = s.yearStyle === 'CALENDAR'
  return (
    <div className="space-y-3 pt-2" style={{ borderTop: '1px solid var(--border)' }} data-testid="numbering-form">
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="md:col-span-2">
          <label className="label" htmlFor="num-prefix">Prefix</label>
          <input id="num-prefix" className="input h-10 font-mono" maxLength={10} value={s.prefix} placeholder={order ? 'e.g. PO' : 'e.g. INV'}
            onChange={e => set('prefix', e.target.value.replace(/\s/g, ''))} />
        </div>
        <div>
          <label className="label" htmlFor="num-year">{order ? 'Year' : 'Financial year'}</label>
          <select id="num-year" className="input h-10" value={s.yearStyle}
            onChange={e => { const y = e.target.value as Series['yearStyle']; setS(x => ({ ...x, yearStyle: y, restartYearly: y === 'NONE' ? false : x.restartYearly })) }}>
            {(order ? ORDER_YEARS : YEARS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="num-position">Year goes</label>
          <select id="num-position" className="input h-10" value={s.yearPosition} disabled={noYear}
            onChange={e => set('yearPosition', e.target.value as Series['yearPosition'])}>
            <option value="BEFORE">Before the number</option>
            <option value="AFTER">After the number</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="num-separator">Separator</label>
          <select id="num-separator" className="input h-10" value={s.separator} onChange={e => set('separator', e.target.value as Series['separator'])}>
            {SEPARATORS.map(([k, l]) => <option key={l} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="num-digits">Digits</label>
          <select id="num-digits" className="input h-10" value={String(s.digits)} onChange={e => set('digits', Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map(d => <option key={d} value={String(d)}>{d === 1 ? '1 (no zeros)' : `${d} (${'0'.repeat(d - 1)}1)`}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
        <div>
          <label className="label" htmlFor="num-next">Next running number{yearly(s) ? ` (${y})` : ''}</label>
          <input id="num-next" className="input h-10 font-mono" inputMode="numeric" value={next} onChange={e => setNext(e.target.value)} />
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
            Coming from other software? Enter one more than your last number there. Numbers already used are skipped.
          </p>
        </div>
        <label className="flex items-start gap-2 text-sm" htmlFor="num-restart" style={{ opacity: noYear ? 0.55 : 1 }}>
          <input id="num-restart" type="checkbox" className="mt-0.5" checked={!noYear && s.restartYearly} disabled={noYear}
            onChange={e => set('restartYearly', e.target.checked)} />
          <span>Start again from 1 each {calendar ? 'calendar' : 'financial'} year
            <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>
              {noYear ? 'Only when the year is part of the number — otherwise numbers would repeat.'
                : `On 1 ${calendar ? 'January' : 'April'} the numbers start from 1 for the new year.`}
            </span>
          </span>
        </label>
      </div>
      <div className="rounded-lg p-3 text-sm" style={{ background: 'var(--bg-surface)' }} aria-live="polite">
        {problem
          ? <p role="alert" data-testid="num-problem" style={{ color: '#b45309' }}>{problem}</p>
          : <p data-testid="num-preview">Your next {view.label.toLowerCase()}: <span className="font-mono font-semibold">{samples[0]}</span>, then <span className="font-mono">{samples[1]}</span></p>}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary h-9 text-sm" onClick={onClose}><X size={14} /> Cancel</button>
        <button type="button" className="btn-primary h-9 text-sm" disabled={!!problem || save.isPending} onClick={() => save.mutate()} data-testid="num-save">
          <Save size={14} /> {save.isPending ? 'Saving…' : 'Save numbering'}
        </button>
      </div>
    </div>
  )
}

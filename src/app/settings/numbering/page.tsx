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
 * Settings → Document numbering (invoicing/service/DocumentNumberService, calc/NumberingRules): how every kind of
 * document the business makes is numbered — the sales documents, purchase orders, bills, goods receipts, transfers,
 * claims, contracts… Each kind can have several series (a branch's, an export series…), each with a name to pick it
 * by when a document is made, one of them the default; each series' prefix, year, separator, digits and starting again
 * each year, and the number its next document gets (to carry on from earlier software). Kinds of documents the business
 * doesn't use (its industry's menu) aren't listed. Numbers are worked out with the server's own rules (lib/numbering)
 * as the settings change; the server checks them again on saving.
 */
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Hash, Pencil, Plus, Save, Star, Trash2, X } from 'lucide-react'
import { numberingApi, seriesName, type SeriesView } from '@/lib/api/numbering'
import {
  clash, formatNumber, gst, GROUPS, label, MAX_NAME, MAX_SEQUENCE, nameProblem, noun, seriesProblem, standard, yearly, type Series,
} from '@/lib/numbering'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { useIndustry } from '@/lib/hooks/useIndustry'
import { LoadError } from '@/components/ui/LoadError'
import { apiError } from '@/lib/utils'

const YEARS: [Series['yearStyle'], string][] = [['SHORT', '26-27'], ['LONG', '2026-27'], ['COMPACT', '2627'], ['NONE', 'No year']]
/** The business's own documents (not GST documents) can carry the calendar year (PO-2026-00001, CTR/2026/00001). */
const OWN_YEARS: [Series['yearStyle'], string][] = [['CALENDAR', '2026 (calendar year)'], ...YEARS]
/** The year a series' next number is written with: the calendar year, or the financial year. */
const yearOf = (style: string, v?: Pick<SeriesView, 'calendarYear' | 'financialYear'>) => (v ? (style === 'CALENDAR' ? v.calendarYear : v.financialYear) : '')
const SEPARATORS: [Series['separator'], string][] = [['/', '/ (slash)'], ['-', '- (hyphen)'], ['', 'None']]

export default function NumberingPage() {
  const { can } = usePermissions()
  const industry = useIndustry()
  const canEdit = can('SETTINGS_COMPANY')
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['document-series'], queryFn: numberingApi.list })
  const [editing, setEditing] = useState<string | null>(null)        // "<type>:<id | standard | new>"
  const byType = useMemo(() => {
    const m = new Map<string, SeriesView[]>()
    for (const v of data ?? []) m.set(v.type, [...(m.get(v.type) ?? []), v])
    return m
  }, [data])
  // the kinds of documents the business uses (its industry's menu)
  const groups = GROUPS.map(g => ({ ...g, kinds: g.kinds.filter(k => byType.has(k.type) && industry.visible(k.route)) })).filter(g => g.kinds.length)

  return (
    <div className="space-y-5" data-testid="numbering-page">
      <div>
        <h1 className="page-title flex items-center gap-2"><Hash size={22} style={{ color: 'var(--gold)' }} /> Document numbering</h1>
        <p className="page-subtitle">
          How each kind of document is numbered — carry on from your earlier software, use your own style, or keep several series
          (a branch&apos;s, an export series) and pick one as you make a document. GST documents have numbers of up to 16 characters
          (letters, digits, “/” and “-”) by the financial year; your other documents can have longer ones and the calendar year.
        </p>
      </div>

      {isLoading && <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading your numbering…</div>}
      {isError && <LoadError error={error} what="Your numbering" onRetry={() => refetch()} />}

      {data && groups.map(g => (
        <section key={g.title} className="space-y-3" data-testid="numbering-group">
          <h2 className="text-sm font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{g.title}</h2>
          {g.kinds.map(k => (
            <KindCard key={k.type} type={k.type} series={byType.get(k.type)!} all={data} canEdit={canEdit} editing={editing}
              setEditing={setEditing} />
          ))}
        </section>
      ))}

      <div className="card text-xs space-y-1.5" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
        <p>Numbers already used are skipped, so no two documents of a kind ever share one. Changing a series changes new documents only;
          a series removed leaves its numbers with the documents it numbered.</p>
        <p>
          A document can also have a number typed for it when you make it. To correct the number of one already made, open it and use
          <strong> Change number</strong> — the reason is kept in the <Link href="/settings/audit-log" className="underline">audit log</Link>.
        </p>
      </div>
    </div>
  )
}

/** A kind of document: its series (the default first), each with its next number; add, change, make default, remove. */
function KindCard({ type, series, all, canEdit, editing, setEditing }: {
  type: string; series: SeriesView[]; all: SeriesView[]; canEdit: boolean; editing: string | null; setEditing: (k: string | null) => void
}) {
  const qc = useQueryClient()
  const refresh = () => { qc.invalidateQueries({ queryKey: ['document-series'] }); qc.invalidateQueries({ queryKey: ['series-of'] }) }
  const makeDefault = useMutation({
    mutationFn: (id: string) => numberingApi.makeDefault(id),
    onSuccess: v => { refresh(); toast.success(`New ${label(type).toLowerCase()} are numbered from ${seriesName(v)} unless another is picked`) },
    onError: (e: unknown) => toast.error(apiError(e, 'The default could not be changed')),
  })
  const remove = useMutation({
    mutationFn: (id: string) => numberingApi.remove(id),
    onSuccess: () => { refresh(); toast.success('Series removed — the documents it numbered keep their numbers') },
    onError: (e: unknown) => toast.error(apiError(e, 'The series could not be removed')),
  })
  const adding = editing === `${type}:new`
  const several = series.length > 1
  return (
    <div className="card space-y-3" data-testid={`numbering-${type}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{label(type)}</p>
        {canEdit && !adding && (
          <button className="btn-ghost h-8 px-2 text-xs" onClick={() => setEditing(`${type}:new`)} data-testid={`numbering-add-${type}`}>
            <Plus size={13} /> Add a series
          </button>
        )}
      </div>
      <div className="space-y-2">
        {series.map(v => {
          const key = `${type}:${v.id ?? 'standard'}`
          return (
            <div key={key} className="rounded-xl px-3 py-2.5" style={{ background: 'var(--bg-surface)' }}
              data-testid={v.isDefault ? 'numbering-default' : 'numbering-series'}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  {(several || v.name) && (
                    <p className="text-sm font-medium flex items-center gap-1.5" data-testid="numbering-name">
                      {seriesName(v)}
                      {v.isDefault && several && <span className="text-[10px] px-1.5 py-0.5 rounded-full"
                        style={{ background: 'rgba(201,168,76,.15)', color: 'var(--gold)' }}>Default</span>}
                    </p>
                  )}
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Next: <span className="font-mono font-semibold" data-testid="numbering-next">{v.nextPreview ?? '—'}</span>
                    <span className="text-xs ml-2" style={{ color: 'var(--text-muted)' }}>
                      {!yearly(v) ? 'running on across years'
                        : v.yearStyle === 'CALENDAR' ? `from 1 each calendar year (${v.calendarYear})` : `from 1 each financial year (${v.financialYear})`}
                      {v.saved ? '' : ' · the standard numbering'}
                    </span>
                  </p>
                </div>
                {canEdit && editing !== key && (
                  <div className="flex flex-wrap gap-1.5">
                    {v.saved && !v.isDefault && (
                      <button className="btn-ghost h-8 px-2 text-xs" disabled={makeDefault.isPending} onClick={() => makeDefault.mutate(v.id!)}
                        data-testid="numbering-make-default"><Star size={13} /> Make default</button>
                    )}
                    {v.saved && !v.isDefault && (
                      <button className="btn-ghost h-8 px-2 text-xs" disabled={remove.isPending}
                        onClick={() => { if (window.confirm(`Remove ${seriesName(v)}? The documents it numbered keep their numbers.`)) remove.mutate(v.id!) }}
                        data-testid="numbering-remove"><Trash2 size={13} /> Remove</button>
                    )}
                    <button className="btn-secondary h-8 px-2 text-xs" onClick={() => setEditing(key)}
                      data-testid={v.isDefault ? `numbering-edit-${type}` : 'numbering-edit'}>
                      <Pencil size={13} /> Change
                    </button>
                  </div>
                )}
              </div>
              {editing === key && <SeriesForm type={type} view={v} all={all} onClose={() => setEditing(null)} />}
            </div>
          )
        })}
      </div>
      {adding && <SeriesForm type={type} view={null} all={all} onClose={() => setEditing(null)} />}
    </div>
  )
}

/** A series changed (view) or added (no view): its name, its numbers as they will look, and the next running number. */
function SeriesForm({ type, view, all, onClose }: { type: string; view: SeriesView | null; all: SeriesView[]; onClose: () => void }) {
  const qc = useQueryClient()
  const base = view ?? all.find(v => v.type === type)
  const [s, setS] = useState<Series>(view
    ? { type, prefix: view.prefix, yearStyle: view.yearStyle, yearPosition: view.yearPosition, separator: view.separator, digits: view.digits,
        restartYearly: view.restartYearly }
    : { ...standard(type), prefix: '' })
  const [name, setName] = useState(view?.name ?? '')
  const [makeDefault, setMakeDefault] = useState(false)
  const [next, setNext] = useState(String(view?.nextNumber ?? 1))
  const set = <K extends keyof Series>(k: K, v: Series[K]) => setS(x => ({ ...x, [k]: v }))
  const nextNo = Number(next)
  const nextBad = !/^\d+$/.test(next.trim()) || nextNo < 1 || nextNo > MAX_SEQUENCE
  const y = yearOf(s.yearStyle, base)
  // a series written like another (of any kind) would mix their numbers: the server refuses it too
  const self = (o: SeriesView) => !!view && o.type === view.type && (view.id ? o.id === view.id : !o.saved)
  const mixes = all.find(o => !self(o) && clash(s, o))
  const problem = seriesProblem(s) ?? nameProblem(name)
    ?? (!view && !name.trim() ? 'Give the series a name to pick it by — “Mumbai branch”, “Exports”.' : null)
    ?? (mixes ? `${mixes.type === type ? 'Another series of ' : 'A series of '}${label(mixes.type).toLowerCase()} already writes numbers like ${formatNumber(s, y, 1)} — give this series a prefix of its own.` : null)
    ?? (nextBad ? `The next number is a whole number from 1 to ${MAX_SEQUENCE.toLocaleString('en-IN')}.` : null)
  const samples = useMemo(() => nextBad ? [] : [formatNumber(s, y, nextNo), formatNumber(s, y, nextNo + 1)], [s, nextNo, nextBad, y])

  const save = useMutation({
    mutationFn: () => {
      const body = {
        prefix: s.prefix.trim(), yearStyle: s.yearStyle, yearPosition: s.yearPosition, separator: s.separator, digits: s.digits,
        restartYearly: s.yearStyle === 'NONE' ? false : s.restartYearly,
        nextNumber: view && nextNo === view.nextNumber ? null : nextNo,
      }
      // the kind's default (its standard numbering included) is saved as its default; another series by its id; a new one added
      if (view?.isDefault) return numberingApi.save(type, { ...body, name: name.trim() })
      return numberingApi.saveSeries({ ...body, id: view?.id ?? null, type, name: name.trim() || null, makeDefault: !view && makeDefault })
    },
    onSuccess: v => {
      qc.invalidateQueries({ queryKey: ['document-series'] })
      qc.invalidateQueries({ queryKey: ['series-of'] })
      toast.success(`${label(type)}${v.name ? ` — ${v.name}` : ''}: the next is ${v.nextPreview ?? 'set'}`)
      onClose()
    },
    onError: (e: unknown) => toast.error(apiError(e, 'The numbering could not be saved')),
  })

  const noYear = s.yearStyle === 'NONE', ownKind = !gst(type), calendar = s.yearStyle === 'CALENDAR'
  return (
    <div className="space-y-3 pt-3 mt-3" style={{ borderTop: '1px solid var(--border)' }} data-testid="numbering-form">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2">
          <label className={`label${view ? '' : ' label-required'}`} htmlFor="num-name">Name</label>
          <input id="num-name" className="input h-10" maxLength={MAX_NAME} value={name} onChange={e => setName(e.target.value)}
            placeholder={view?.isDefault ? 'Optional — e.g. Head office' : 'e.g. Mumbai branch, Exports'} />
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>How it is picked when {noun(type) === 'expense' ? 'an expense' : `a ${noun(type)}`} is made.</p>
        </div>
        {!view && (
          <label className="flex items-start gap-2 text-sm md:pt-6" htmlFor="num-default">
            <input id="num-default" type="checkbox" className="mt-0.5" checked={makeDefault} onChange={e => setMakeDefault(e.target.checked)} />
            <span>Make it the default<span className="block text-xs" style={{ color: 'var(--text-muted)' }}>New {label(type).toLowerCase()} are numbered from it unless another is picked.</span></span>
          </label>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="md:col-span-2">
          <label className="label" htmlFor="num-prefix">Prefix</label>
          <input id="num-prefix" className="input h-10 font-mono" maxLength={10} value={s.prefix} placeholder={`e.g. ${standard(type).prefix}`}
            onChange={e => set('prefix', e.target.value.replace(/\s/g, ''))} />
        </div>
        <div>
          <label className="label" htmlFor="num-year">{ownKind ? 'Year' : 'Financial year'}</label>
          <select id="num-year" className="input h-10" value={s.yearStyle}
            onChange={e => { const y = e.target.value as Series['yearStyle']; setS(x => ({ ...x, yearStyle: y, restartYearly: y === 'NONE' ? false : x.restartYearly })) }}>
            {(ownKind ? OWN_YEARS : YEARS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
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
      <div className="rounded-lg p-3 text-sm" style={{ background: 'var(--bg-card)' }} aria-live="polite">
        {problem
          ? <p role="alert" data-testid="num-problem" style={{ color: '#b45309' }}>{problem}</p>
          : <p data-testid="num-preview">Your next {noun(type)}: <span className="font-mono font-semibold">{samples[0]}</span>, then <span className="font-mono">{samples[1]}</span></p>}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary h-9 text-sm" onClick={onClose}><X size={14} /> Cancel</button>
        <button type="button" className="btn-primary h-9 text-sm" disabled={!!problem || save.isPending} onClick={() => save.mutate()} data-testid="num-save">
          <Save size={14} /> {save.isPending ? 'Saving…' : view ? 'Save numbering' : 'Add the series'}
        </button>
      </div>
    </div>
  )
}

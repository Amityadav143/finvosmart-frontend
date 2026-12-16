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
 * The number a new document gets: the next of a numbering series (Settings → Document numbering) — the series picked
 * here when its kind has more than one, else its only one — or a number typed for it, checked as the server checks it
 * (its kind's rules; the server checks again that no other document has it). Nothing is used up until it is saved.
 */
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { numberingApi, seriesName } from '@/lib/api/numbering'
import { financialYear, gst, maxLength, numberProblem, otherYearIn } from '@/lib/numbering'
import { usePermissions } from '@/lib/hooks/usePermissions'

/** What a form keeps for its number: the series picked (null: the kind's default) and the number typed (empty: none). */
export interface NumberChoice { seriesId: string | null; number: string }

export const emptyChoice = (): NumberChoice => ({ seriesId: null, number: '' })

/**
 * What a form sends for its number: the number typed (as {@code field}), else the series picked — nothing when the
 * default series numbers it.
 */
export function numberBody(c: NumberChoice, field = 'documentNumber'): Record<string, string> {
  const typed = c.number.trim()
  if (typed) return { [field]: typed }
  return c.seriesId ? { seriesId: c.seriesId } : {}
}

/** What is wrong with the number typed (null: none typed, or it is fine). */
export function choiceProblem(c: NumberChoice, type: string): string | null {
  const typed = c.number.trim()
  return typed ? numberProblem(typed, type) : null
}

export function DocumentNumberField({ type, date, value, onChange, id = 'doc-number', label = 'Number', className, hint, pickOnly }: {
  /** the kind of document (NumberingRules.TYPES) */
  type: string
  /** the document's date (ISO): the year its number is for — today when left out */
  date?: string
  value: NumberChoice
  onChange: (v: NumberChoice) => void
  id?: string
  label?: string
  className?: string
  /** said under the field instead of the usual words, when nothing is typed */
  hint?: React.ReactNode
  /** only the series to pick (no number to type) — for documents made later, like a schedule's invoices; nothing when the kind has one */
  pickOnly?: boolean
}) {
  const { can } = usePermissions()
  const day = date && /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : undefined
  const { data: series, isError } = useQuery({
    queryKey: ['series-of', type, day ?? ''], queryFn: () => numberingApi.of(type, day), staleTime: 15_000, retry: false,
  })
  const list = series ?? []
  const chosen = list.find(s => value.seriesId != null && s.id === value.seriesId) ?? list.find(s => s.isDefault) ?? list[0]
  const typed = value.number.trim()
  const bad = typed ? numberProblem(typed, type) : null
  const fy = day && gst(type) ? financialYear(day) : ''
  const slip = typed && fy && !bad ? otherYearIn(typed, fy) : null
  const pick = list.length > 1
  const settings = can('SETTINGS_VIEW') ? <> (<Link href="/settings/numbering" className="underline">numbering</Link>)</> : null
  if (pickOnly) {
    if (!pick) return null
    return (
      <div className={className} data-testid={`docnum-${type}`}>
        <label className="label" htmlFor={`${id}-series`}>{label}</label>
        <select id={`${id}-series`} className="input h-10" value={chosen?.id ?? ''} data-testid="docnum-series"
          onChange={e => onChange({ ...value, seriesId: e.target.value || null })}>
          {list.map(s => <option key={s.id ?? 'standard'} value={s.id ?? ''}>{seriesName(s)}{s.isDefault ? ' (default)' : ''}</option>)}
        </select>
        {hint && <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>{hint}</p>}
      </div>
    )
  }

  return (
    <div className={className} data-testid={`docnum-${type}`}>
      {pick && (
        <div className="mb-2">
          <label className="label" htmlFor={`${id}-series`}>Numbering series</label>
          <select id={`${id}-series`} className="input h-10" value={chosen?.id ?? ''} disabled={!!typed} data-testid="docnum-series"
            onChange={e => onChange({ ...value, seriesId: e.target.value || null })}>
            {list.map(s => (
              <option key={s.id ?? 'standard'} value={s.id ?? ''}>
                {seriesName(s)}{s.isDefault ? ' (default)' : ''}{s.nextPreview && s.name ? ` — next ${s.nextPreview}` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="input h-10 font-mono" maxLength={maxLength(type)} value={value.number} data-testid="docnum-number"
        placeholder={chosen?.nextPreview ? `${chosen.nextPreview} (next)` : 'The next in the series'} aria-describedby={`${id}-hint`}
        onChange={e => onChange({ ...value, number: e.target.value.replace(/\s/g, '') })} />
      <p id={`${id}-hint`} className="text-[11px] mt-1" role={bad ? 'alert' : undefined} data-testid="docnum-hint"
        style={{ color: bad || slip ? '#b45309' : 'var(--text-muted)' }}>
        {bad ?? (slip ? `This number is for ${slip}, not ${fy.slice(2)} — check it before saving.`
          : typed ? 'Your own number — no other document may have it.'
          : hint ?? (isError ? 'The next number is given when you save.'
            : <>Left empty: the next {pick ? 'of the series picked' : 'in the series'}{settings}.</>))}
      </p>
    </div>
  )
}

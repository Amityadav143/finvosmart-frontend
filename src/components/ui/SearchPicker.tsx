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

import { useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from '@/lib/hooks'

/**
 * A search box that offers matches as one types (the server's search), then shows the one chosen with a Change button.
 * Used for customers, suppliers, people, contracts and documents across warranty claims, projects and contracts.
 */
export function SearchPicker<T extends { id: string }>({ label, chosen, onChange, search, title, sub, placeholder, testId, required, queryKey }: {
  label: string; chosen: T | null; onChange: (v: T | null) => void; search: (q: string) => Promise<T[]>
  title: (t: T) => string; sub?: (t: T) => string | null | undefined; placeholder?: string; testId?: string; required?: boolean; queryKey: string
}) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const q = useDebounce(text, 250)
  const id = useId()
  const { data = [], isFetching } = useQuery({ queryKey: ['search-picker', queryKey, q], queryFn: () => search(q.trim()), enabled: open && !chosen })
  if (chosen) return (
    <div>
      <span className={`label ${required ? 'label-required' : ''}`}>{label}</span>
      <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }} data-testid={testId ? `${testId}-chosen` : undefined}>
        <span className="min-w-0"><span className="block text-sm font-medium truncate">{title(chosen)}</span>
          {sub?.(chosen) && <span className="block text-xs truncate" style={{ color: 'var(--text-muted)' }}>{sub(chosen)}</span>}</span>
        <button type="button" className="btn-ghost h-8 text-xs" onClick={() => { onChange(null); setText('') }}>Change</button>
      </div>
    </div>
  )
  return (
    <div className="relative">
      <label className={`label ${required ? 'label-required' : ''}`} htmlFor={id}>{label}</label>
      <input id={id} className="input h-10" value={text} placeholder={placeholder} autoComplete="off" data-testid={testId}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={e => { setText(e.target.value); setOpen(true) }} />
      {open && (
        <ul className="absolute z-30 mt-1 w-full rounded-xl overflow-hidden" role="listbox"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', boxShadow: 'var(--shadow-modal)' }}>
          {data.length === 0
            ? <li className="px-3 py-2 text-xs" style={{ color: 'var(--text-muted)' }}>{isFetching ? 'Looking…' : q.trim() ? 'Nothing found.' : 'Type to search.'}</li>
            : data.map(t => (
              <li key={t.id} role="option" aria-selected={false} className="px-3 py-2 cursor-pointer" style={{ borderBottom: '1px solid var(--border)' }}
                onMouseDown={e => e.preventDefault()} onClick={() => { onChange(t); setOpen(false) }} data-testid={testId ? `${testId}-option` : undefined}>
                <span className="block text-sm">{title(t)}</span>
                {sub?.(t) && <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>{sub(t)}</span>}
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}

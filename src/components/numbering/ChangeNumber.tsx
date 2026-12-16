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
 * "Change number" on one of the business's own documents — a supplier bill, a goods receipt, a transfer, a claim, a
 * contract… (DocumentNumberService.renumber): another number, checked as the server checks it, with the reason the
 * audit log keeps. The entries in the books and the stock register that name the document follow. Shown to those who
 * manage the kind, and not on a document that keeps its number (a cancelled one, an undone depreciation run).
 */
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Hash } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { numberingApi } from '@/lib/api/numbering'
import { changers, maxLength, noun, numberProblem, reasonProblem } from '@/lib/numbering'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { apiError } from '@/lib/utils'

/** The states in which a document keeps its number (as DocumentNumberService.LOOKUPS). */
const KEEPS: Record<string, string[]> = { DEPRECIATION_RUN: ['UNDONE'], MATERIAL_REQUEST: [], CONTRACT: [], RECURRING_INVOICE: [] }
export const keepsNumber = (type: string, status?: string | null) => !!status && (KEEPS[type] ?? ['CANCELLED']).includes(status)

/** Kinds whose documents are in the books: their entries follow, and a period locked for filing keeps their numbers. */
const IN_BOOKS = ['SUPPLIER_BILL', 'EXPENSE', 'SUPPLIER_CREDIT_NOTE', 'DEPRECIATION_RUN']

export function ChangeNumberButton({ type, id, number, status, onDone, className }: {
  type: string; id: string; number: string; status?: string | null
  /** after the change, with the new number */
  onDone?: (to: string) => void
  className?: string
}) {
  const { canAny } = usePermissions()
  const [open, setOpen] = useState(false)
  if (!canAny(...changers(type)) || keepsNumber(type, status)) return null
  return (
    <>
      <button type="button" className={className ?? 'btn-ghost h-8 px-2 text-xs'} onClick={() => setOpen(true)} data-testid="change-number">
        <Hash size={13} /> Change number
      </button>
      {open && <ChangeNumberDialog type={type} id={id} number={number} onClose={() => setOpen(false)}
        onDone={to => { setOpen(false); onDone?.(to) }} />}
    </>
  )
}

export function ChangeNumberDialog({ type, id, number, onClose, onDone }: {
  type: string; id: string; number: string; onClose: () => void; onDone: (to: string) => void
}) {
  const qc = useQueryClient()
  const [value, setValue] = useState(number)
  const [reason, setReason] = useState('')
  const typed = value.trim()
  const bad = typed === number ? null : numberProblem(typed, type)
  const why = reasonProblem(reason)
  const go = useMutation({
    mutationFn: () => numberingApi.renumber(type, id, typed, reason.trim()),
    onSuccess: r => {
      toast.success(r.from === r.to ? 'The number is unchanged' : `Renumbered ${r.from} → ${r.to}`)
      qc.invalidateQueries()
      onDone(r.to)
    },
    onError: (e: unknown) => toast.error(apiError(e, 'The number could not be changed')),
  })
  return (
    <Modal open onClose={onClose} title={`Change the ${noun(type)}'s number`} subtitle={number} size="sm">
      <div className="space-y-3" data-testid="change-number-form">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          For keeping your serial numbers in order. {IN_BOOKS.includes(type)
            ? 'Its entries in the books say the new number too; one dated in a period locked for filing keeps its number.'
            : 'Everything that shows it shows the new number.'} The change and its reason go in the audit log.
        </p>
        <div>
          <label className="label label-required" htmlFor="change-number-value">New number</label>
          <input id="change-number-value" className="input h-10 font-mono" maxLength={maxLength(type)} value={value}
            onChange={e => setValue(e.target.value.replace(/\s/g, ''))} />
          {bad && <p className="text-xs mt-1" role="alert" style={{ color: '#b45309' }}>{bad}</p>}
        </div>
        <div>
          <label className="label label-required" htmlFor="change-number-reason">Why</label>
          <input id="change-number-reason" className="input h-10" maxLength={300} value={reason} onChange={e => setReason(e.target.value)}
            placeholder="e.g. Continuing our earlier register" />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10" onClick={onClose}>Keep it</button>
          <button type="button" className="btn-primary h-10" data-testid="change-number-save"
            disabled={!typed || typed === number || !!bad || !!why || go.isPending} onClick={() => go.mutate()}>
            {go.isPending ? 'Changing…' : 'Change number'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

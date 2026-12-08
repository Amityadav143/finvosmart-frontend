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

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Download, Eye, FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { PdfViewer } from '@/components/pdf/PdfViewer'
import { expensesApi } from '@/lib/api/expenses'
import { ACCEPT, fileProblem, forKeeping } from '@/lib/billReader/read'
import { apiError, downloadBlob, formatDate } from '@/lib/utils'
import type { ExpenseClaimReceipt, ExpenseClaimStatus } from '@/types/expenses'

const STYLE: Record<ExpenseClaimStatus, { bg: string; fg: string }> = {
  DRAFT: { bg: 'rgba(100,116,139,0.14)', fg: '#475569' },
  SUBMITTED: { bg: 'rgba(37,99,235,0.10)', fg: '#1d4ed8' },
  SENT_BACK: { bg: 'rgba(180,83,9,0.12)', fg: '#b45309' },
  APPROVED: { bg: 'rgba(13,148,136,0.12)', fg: '#0f766e' },
  PAID: { bg: 'rgba(21,128,61,0.12)', fg: '#15803d' },
  REJECTED: { bg: 'rgba(220,38,38,0.10)', fg: '#b91c1c' },
  CANCELLED: { bg: 'rgba(100,116,139,0.14)', fg: '#475569' },
}

/** A claim's status as a chip. */
export function ClaimChip({ status, label }: { status: ExpenseClaimStatus; label: string }) {
  const s = STYLE[status] ?? STYLE.DRAFT
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap" style={{ background: s.bg, color: s.fg }}
    data-testid="claim-status">{label}</span>
}

const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

/** A claim's receipts: PDFs or photos kept as uploaded — shown, saved, added and removed while the claim allows. */
export function ClaimReceipts({ claimId, receipts, canAdd, canRemove, onChanged }: {
  claimId: string; receipts: ExpenseClaimReceipt[]; canAdd: boolean; canRemove: boolean; onChanged: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [viewing, setViewing] = useState<ExpenseClaimReceipt | null>(null)
  const [removing, setRemoving] = useState<ExpenseClaimReceipt | null>(null)
  const add = useMutation({
    mutationFn: async (f: File) => {
      const bad = fileProblem(f)
      if (bad) throw new Error(bad)
      return expensesApi.addReceipt(claimId, await forKeeping(f))
    },
    onSuccess: d => { toast.success(`${d.fileName} kept with the claim`); onChanged() },
    onError: (e: unknown) => toast.error(e instanceof Error && !(e as { response?: unknown }).response ? e.message : apiError(e, 'The receipt could not be kept')),
  })
  const remove = useMutation({
    mutationFn: (r: ExpenseClaimReceipt) => expensesApi.removeReceipt(claimId, r.id),
    onSuccess: () => { setRemoving(null); toast.success('Receipt removed'); onChanged() },
    onError: e => toast.error(apiError(e, 'The receipt could not be removed')),
  })
  const save = async (r: ExpenseClaimReceipt) => {
    try { downloadBlob(await expensesApi.receipt(claimId, r.id), r.fileName, { always: true }) }
    catch (e) { toast.error(apiError(e, 'The receipt could not be downloaded')) }
  }
  return (
    <section className="card space-y-2" aria-label="Receipts" data-testid="claim-receipts">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-sm flex items-center gap-1.5"><Paperclip size={14} aria-hidden />Receipts ({receipts.length})</h2>
        {canAdd && (
          <>
            <button type="button" className="btn-secondary h-8 text-xs" onClick={() => input.current?.click()} disabled={add.isPending} data-testid="receipt-add">
              <Upload size={13} aria-hidden />{add.isPending ? 'Keeping…' : 'Add a receipt'}</button>
            <input ref={input} type="file" hidden accept={ACCEPT} data-testid="receipt-input"
              onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) add.mutate(f) }} />
          </>
        )}
      </div>
      {receipts.length === 0 && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No receipt yet{canAdd ? ' — add a photo or PDF of each bill, so it can be approved without asking.' : '.'}</p>}
      <div className="space-y-1.5">
        {receipts.map(r => (
          <div key={r.id} className="rounded-xl px-3 py-2 text-sm flex items-center gap-2" style={{ background: 'var(--bg-surface)' }} data-testid="claim-receipt">
            {r.contentType === 'application/pdf' ? <FileText size={15} aria-hidden /> : <ImageIcon size={15} aria-hidden />}
            <div className="flex-1 min-w-0">
              <p className="truncate font-medium">{r.fileName}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{size(r.sizeBytes)}{r.at ? ` · ${formatDate(r.at)}` : ''}</p>
            </div>
            <button type="button" className="btn-icon w-8 h-8" aria-label={`Show ${r.fileName}`} onClick={() => setViewing(r)}><Eye size={14} /></button>
            <button type="button" className="btn-icon w-8 h-8" aria-label={`Save ${r.fileName}`} onClick={() => save(r)}><Download size={14} /></button>
            {canRemove && <button type="button" className="btn-icon w-8 h-8" aria-label={`Remove ${r.fileName}`} onClick={() => setRemoving(r)}><Trash2 size={14} /></button>}
          </div>
        ))}
      </div>
      {viewing && <Viewer claimId={claimId} receipt={viewing} onClose={() => setViewing(null)} />}
      {removing && (
        <Modal open onClose={() => setRemoving(null)} title={`Remove ${removing.fileName}?`} size="sm">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>It is no longer kept with this claim.</p>
          <div className="flex justify-end gap-2 mt-4">
            <button className="btn-secondary h-9" onClick={() => setRemoving(null)}>Keep it</button>
            <button className="btn-danger h-9" disabled={remove.isPending} onClick={() => remove.mutate(removing)} data-testid="confirm-remove-receipt">Remove</button>
          </div>
        </Modal>
      )}
    </section>
  )
}

function Viewer({ claimId, receipt, onClose }: { claimId: string; receipt: ExpenseClaimReceipt; onClose: () => void }) {
  const { data, error } = useQuery({ queryKey: ['claim-receipt', claimId, receipt.id], queryFn: () => expensesApi.receipt(claimId, receipt.id), staleTime: 300_000 })
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!data || receipt.contentType === 'application/pdf') return
    const u = URL.createObjectURL(data)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [data, receipt.contentType])
  return (
    <Modal open onClose={onClose} title={receipt.fileName} size="lg">
      {error && <p className="text-sm" style={{ color: '#dc2626' }}>{apiError(error, 'The receipt could not be loaded')}</p>}
      {!error && !data && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</p>}
      {data && receipt.contentType === 'application/pdf' && <PdfViewer data={data} title={receipt.fileName} maxWidth={760} testId="claim-receipt-pdf" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {data && url && <img src={url} alt={receipt.fileName} style={{ maxWidth: '100%', height: 'auto', borderRadius: 8 }} data-testid="claim-receipt-image" />}
    </Modal>
  )
}

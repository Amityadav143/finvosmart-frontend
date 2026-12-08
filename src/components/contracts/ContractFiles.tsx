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
import { LABELS } from './ContractParts'
import { contractsApi } from '@/lib/api/contracts'
import { ACCEPT, fileProblem, forKeeping } from '@/lib/billReader/read'
import { apiError, downloadBlob, formatDate } from '@/lib/utils'
import type { ContractDocument, DocumentLabel } from '@/types/contracts'

const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const LABEL_WORD = Object.fromEntries(LABELS.map(l => [l.value, l.label])) as Record<DocumentLabel, string>

/** The contract's files: the signed copy, drafts, amendments — a PDF or a photo each, kept as uploaded. */
export function ContractFiles({ contractId, files, canEdit, onChanged }: { contractId: string; files: ContractDocument[]; canEdit: boolean; onChanged: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [label, setLabel] = useState<DocumentLabel>(files.some(f => f.label === 'SIGNED') ? 'OTHER' : 'SIGNED')
  const [viewing, setViewing] = useState<ContractDocument | null>(null)
  const [removing, setRemoving] = useState<ContractDocument | null>(null)
  const add = useMutation({
    mutationFn: async (f: File) => {
      const bad = fileProblem(f)
      if (bad) throw new Error(bad)
      return contractsApi.attach(contractId, await forKeeping(f), label)
    },
    onSuccess: d => { toast.success(`${d.fileName} kept with the contract`); onChanged() },
    onError: (e: unknown) => toast.error(e instanceof Error && !(e as any).response ? e.message : apiError(e, 'The file could not be kept')),
  })
  const remove = useMutation({
    mutationFn: (d: ContractDocument) => contractsApi.detach(contractId, d.id),
    onSuccess: () => { setRemoving(null); toast.success('Removed'); onChanged() },
    onError: e => toast.error(apiError(e, 'The file could not be removed')),
  })
  const save = async (d: ContractDocument) => {
    try { downloadBlob(await contractsApi.document(contractId, d.id), d.fileName, { always: true }) }
    catch (e) { toast.error(apiError(e, 'The file could not be downloaded')) }
  }
  return (
    <section className="card space-y-2" aria-label="Files" data-testid="contract-files">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-sm flex items-center gap-1.5"><Paperclip size={14} aria-hidden />Files ({files.length})</h3>
        {canEdit && (
          <div className="flex items-center gap-2">
            <select className="input h-8 text-xs w-36" value={label} onChange={e => setLabel(e.target.value as DocumentLabel)} aria-label="What the file is">
              {LABELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}</select>
            <button type="button" className="btn-secondary h-8 text-xs" onClick={() => input.current?.click()} disabled={add.isPending} data-action="attach">
              <Upload size={13} aria-hidden />{add.isPending ? 'Keeping…' : 'Add a file'}</button>
            <input ref={input} type="file" hidden accept={ACCEPT} data-testid="contract-file-input"
              onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) add.mutate(f) }} />
          </div>
        )}
      </div>
      {files.length === 0 && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No file kept yet{canEdit ? ' — add the signed copy (PDF or photo), so it is found with the contract.' : '.'}</p>}
      <div className="space-y-1.5">
        {files.map(d => (
          <div key={d.id} className="rounded-xl px-3 py-2 text-sm flex items-center gap-2" style={{ background: 'var(--bg-surface)' }} data-testid="contract-file">
            {d.contentType === 'application/pdf' ? <FileText size={15} aria-hidden /> : <ImageIcon size={15} aria-hidden />}
            <div className="flex-1 min-w-0">
              <p className="truncate font-medium">{d.fileName} <span className="badge ml-1" style={{ color: d.label === 'SIGNED' ? '#15803d' : '#475569',
                background: d.label === 'SIGNED' ? 'rgba(34,197,94,0.13)' : 'rgba(100,116,139,0.12)' }}>{LABEL_WORD[d.label] ?? d.label}</span></p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{size(d.size)} · {formatDate(d.uploadedAt)}{d.uploadedBy ? ` · ${d.uploadedBy}` : ''}</p>
            </div>
            <button type="button" className="btn-icon w-8 h-8" aria-label={`Show ${d.fileName}`} onClick={() => setViewing(d)}><Eye size={14} /></button>
            <button type="button" className="btn-icon w-8 h-8" aria-label={`Save ${d.fileName}`} onClick={() => save(d)}><Download size={14} /></button>
            {canEdit && <button type="button" className="btn-icon w-8 h-8" aria-label={`Remove ${d.fileName}`} onClick={() => setRemoving(d)}><Trash2 size={14} /></button>}
          </div>
        ))}
      </div>
      {viewing && <Viewer contractId={contractId} file={viewing} onClose={() => setViewing(null)} />}
      {removing && (
        <Modal open onClose={() => setRemoving(null)} title={`Remove ${removing.fileName}?`} size="sm">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>It is no longer kept with this contract. The contract stays as it is.</p>
          <div className="flex justify-end gap-2 mt-4">
            <button className="btn-secondary h-9" onClick={() => setRemoving(null)}>Keep it</button>
            <button className="btn-danger h-9" disabled={remove.isPending} onClick={() => remove.mutate(removing)} data-action="confirm-remove">Remove</button>
          </div>
        </Modal>
      )}
    </section>
  )
}

function Viewer({ contractId, file, onClose }: { contractId: string; file: ContractDocument; onClose: () => void }) {
  const { data, error } = useQuery({ queryKey: ['contract-file', contractId, file.id], queryFn: () => contractsApi.document(contractId, file.id), staleTime: 300_000 })
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!data || file.contentType === 'application/pdf') return
    const u = URL.createObjectURL(data)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [data, file.contentType])
  return (
    <Modal open onClose={onClose} title={file.fileName} size="lg">
      {error && <p className="text-sm" style={{ color: '#dc2626' }}>{apiError(error, 'The file could not be loaded')}</p>}
      {!error && !data && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</p>}
      {data && file.contentType === 'application/pdf' && <PdfViewer data={data} title={file.fileName} maxWidth={760} testId="contract-file-pdf" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {data && url && <img src={url} alt={file.fileName} style={{ maxWidth: '100%', height: 'auto', borderRadius: 8 }} data-testid="contract-file-image" />}
    </Modal>
  )
}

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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { FileText, ImagePlus, Save } from 'lucide-react'
import { companyDocumentsApi, type CompanyDocumentSettings } from '@/lib/api/invoicing'
import { apiError } from '@/lib/utils'
import { LoadError } from '@/components/ui/LoadError'
import { PICTURE_ACCEPT, PictureProblem, printablePicture } from '@/lib/printablePicture'

/**
 * The company's logo and footer line on its invoices, quotations and other documents — drafts included — on every
 * plan. The logo is uploaded once (the server keeps a clean PNG of it); the footer replaces the standard line at the
 * foot of every page, and drafts can have one of their own.
 */
export function DocumentBranding({ canEdit = true }: { canEdit?: boolean }) {
  const qc = useQueryClient()
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['company-documents'], queryFn: companyDocumentsApi.get })
  const [showLogo, setShowLogo] = useState(true)
  const [footer, setFooter] = useState('')
  const [draftFooter, setDraftFooter] = useState('')
  const [thumb, setThumb] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!data) return
    setShowLogo(data.showLogo); setFooter(data.footer ?? ''); setDraftFooter(data.draftFooter ?? '')
  }, [data])

  // the logo as it is kept (a PNG the server wrote), shown from the server — never the file as chosen
  useEffect(() => {
    if (!data?.logoId) { setThumb(null); return }
    let url: string | null = null
    let gone = false
    companyDocumentsApi.logo().then(b => { if (!gone) { url = URL.createObjectURL(b); setThumb(url) } }).catch(() => setThumb(null))
    return () => { gone = true; if (url) URL.revokeObjectURL(url) }
  }, [data?.logoId])

  const settled = (d: CompanyDocumentSettings) => { qc.setQueryData(['company-documents'], d) }
  const save = useMutation({
    mutationFn: () => companyDocumentsApi.save({ showLogo, footer: footer.trim() || null, draftFooter: draftFooter.trim() || null }),
    onSuccess: d => { settled(d); toast.success('Saved — your documents print with these from now on') },
    onError: (e: any) => toast.error(apiError(e, 'Could not save')),
  })
  const remove = useMutation({
    mutationFn: companyDocumentsApi.removeLogo,
    onSuccess: d => { settled(d); toast.success('Logo removed from your documents') },
    onError: (e: any) => toast.error(apiError(e, 'Could not remove the logo')),
  })
  const upload = async (file: File) => {
    setBusy(true)
    try {
      // WebP, SVG and other pictures the server can't print are drawn into a PNG here first
      settled(await companyDocumentsApi.uploadLogo(await printablePicture(file)))
      toast.success('Logo added — it prints on your documents')
    } catch (e) {
      toast.error(e instanceof PictureProblem ? e.message : apiError(e, 'The logo could not be added'))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  if (isLoading) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading the logo and footer…</div>
  if (isError || !data) return <LoadError error={error} what="The logo and footer settings" onRetry={() => refetch()} />
  const max = data.maxFooter
  const dirty = showLogo !== data.showLogo || footer.trim() !== (data.footer ?? '') || draftFooter.trim() !== (data.draftFooter ?? '')
  const tooLong = footer.trim().length > max || draftFooter.trim().length > max

  return (
    <div className="card space-y-4" data-testid="document-branding">
      <div>
        <h3 className="font-semibold flex items-center gap-2"><FileText className="w-4 h-4" style={{ color: 'var(--gold)' }} />Logo and footer on your documents</h3>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
          Printed on your invoices, quotations, proformas, challans and notes — drafts too. A design of your own under Settings → Templates can set more.
        </p>
      </div>

      <fieldset disabled={!canEdit} className="space-y-4" style={{ border: 0, padding: 0, margin: 0, marginTop: 16, minWidth: 0 }}>
        <div className="space-y-2">
          <p className="label">Logo</p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center justify-center rounded" style={{ width: 160, height: 64, border: '1px dashed var(--border)', background: '#fff' }}>
              {thumb ? <img src={thumb} alt="Your logo" data-testid="documents-logo" style={{ maxWidth: 150, maxHeight: 56, objectFit: 'contain' }} />
                : <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>No logo yet</span>}
            </div>
            <input ref={input} id="documents-logo-file" type="file" accept={PICTURE_ACCEPT} className="sr-only" disabled={!canEdit || busy}
              onChange={e => { const f = e.target.files?.[0]; if (f) upload(f) }} />
            <label htmlFor="documents-logo-file" className="btn-secondary h-9 text-sm" aria-disabled={!canEdit || busy}
              style={{ cursor: !canEdit || busy ? 'not-allowed' : 'pointer' }}><ImagePlus size={14} /> {busy ? 'Uploading…' : data.hasLogo ? 'Change logo' : 'Upload logo'}</label>
            {data.hasLogo && (
              <button type="button" className="btn-secondary h-9 text-sm" onClick={() => remove.mutate()} disabled={remove.isPending} id="documents-logo-remove">Remove</button>
            )}
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>PNG, JPEG, WebP or SVG, up to 5 MB; a transparent PNG or an SVG looks best.</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" id="documents-show-logo" checked={showLogo} onChange={e => setShowLogo(e.target.checked)} />
            Print the logo on documents
          </label>
        </div>

        <div>
          <label className="label" htmlFor="documents-footer">Footer on every page</label>
          <input id="documents-footer" className="input h-10" value={footer} maxLength={max + 20} placeholder={data.standardFooter}
            onChange={e => setFooter(e.target.value)} />
          <p className="text-[11px] mt-1" style={{ color: footer.trim().length > max ? '#dc2626' : 'var(--text-muted)' }}>
            {footer.trim() ? `${footer.trim().length} of ${max} characters.` : `Left empty, the page says: “${data.standardFooter}”.`} The page number prints beside it.
          </p>
        </div>
        <div>
          <label className="label" htmlFor="documents-draft-footer">Footer on drafts</label>
          <input id="documents-draft-footer" className="input h-10" value={draftFooter} maxLength={max + 20}
            placeholder="e.g. Draft for your approval — not a tax invoice" onChange={e => setDraftFooter(e.target.value)} />
          <p className="text-[11px] mt-1" style={{ color: draftFooter.trim().length > max ? '#dc2626' : 'var(--text-muted)' }}>
            {draftFooter.trim() ? `${draftFooter.trim().length} of ${max} characters.` : 'Left empty, drafts print the same footer as the others.'} Drafts are also marked DRAFT across the page.
          </p>
        </div>
        <div className="flex justify-end">
          <button type="button" className="btn-primary h-9 text-sm" onClick={() => save.mutate()} disabled={!dirty || tooLong || save.isPending} id="documents-save">
            <Save className="w-4 h-4" />{save.isPending ? 'Saving…' : 'Save logo and footer'}
          </button>
        </div>
      </fieldset>
    </div>
  )
}

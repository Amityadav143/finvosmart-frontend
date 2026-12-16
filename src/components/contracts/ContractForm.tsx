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

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { SearchPicker } from '@/components/ui/SearchPicker'
import { FREQUENCIES, PARTIES, TYPES } from './ContractParts'
import { contractsApi } from '@/lib/api/contracts'
import { apiError } from '@/lib/apiError'
import { todayIST } from '@/lib/money'
import type { BillingFrequency, ContractDetail, ContractInput, ContractParty, ContractType, PartyType } from '@/types/contracts'
import type { ProjectChoice } from '@/types/projects'
import { DocumentNumberField, choiceProblem, emptyChoice, numberBody, type NumberChoice } from '@/components/numbering/DocumentNumberField'

const GSTIN = /^[0-9]{2}[A-Z0-9]{13}$/

/**
 * A contract's details, new or changed: the other party (a customer or supplier from the lists, or anyone typed in),
 * the term, the value and how it is billed, when to be reminded, the notice period and whether it renews by itself.
 */
export function ContractForm({ contract, onClose, onSaved }: { contract?: ContractDetail | null; onClose: () => void; onSaved: (c: ContractDetail) => void }) {
  const editing = !!contract
  const [title, setTitle] = useState(contract?.title ?? '')
  const [type, setType] = useState<ContractType>(contract?.type ?? 'SERVICE_AGREEMENT')
  const [partyType, setPartyType] = useState<PartyType>(contract?.partyType ?? 'CUSTOMER')
  const [party, setParty] = useState<ContractParty | null>(contract?.partyId ? { id: contract.partyId, name: contract.partyName, gstin: contract.partyGstin } : null)
  const [partyName, setPartyName] = useState(!contract?.partyId ? contract?.partyName ?? '' : '')
  const [gstin, setGstin] = useState(contract?.partyGstin ?? '')
  const [start, setStart] = useState(contract?.startDate ?? todayIST())
  const [end, setEnd] = useState(contract?.endDate ?? '')
  const [value, setValue] = useState(contract?.contractValue != null ? String(contract.contractValue) : '')
  const [currency, setCurrency] = useState(contract?.currency ?? 'INR')
  const [frequency, setFrequency] = useState<BillingFrequency | ''>(contract?.billingFrequency ?? '')
  const [remind, setRemind] = useState(String(contract?.renewalReminderDays ?? 60))
  const [notice, setNotice] = useState(contract?.noticePeriodDays != null ? String(contract.noticePeriodDays) : '')
  const [autoRenew, setAutoRenew] = useState(contract?.autoRenew ?? false)
  const [owner, setOwner] = useState<ProjectChoice | null>(contract?.ownerId ? { id: contract.ownerId, name: contract.ownerName ?? '' } : null)
  const [paymentTerms, setPaymentTerms] = useState(contract?.paymentTerms ?? '')
  const [keyTerms, setKeyTerms] = useState(contract?.keyTerms ?? '')
  const [description, setDescription] = useState(contract?.description ?? '')
  const listed = partyType === 'CUSTOMER' || partyType === 'VENDOR'
  const [typed, setTyped] = useState(!!contract && !contract.partyId && listed)
  const [num, setNum] = useState<NumberChoice>(emptyChoice())
  const fromList = listed && !typed

  const problems: string[] = []
  if (!title.trim()) problems.push('Enter the contract’s title')
  if (fromList ? !party : !partyName.trim()) problems.push(fromList ? `Choose the ${partyType === 'CUSTOMER' ? 'customer' : 'supplier'}` : 'Enter the other party’s name')
  if (!start) problems.push('Enter the start date')
  if (start && end && end < start) problems.push('The contract can’t end before it starts')
  if (value.trim() !== '' && (Number.isNaN(Number(value)) || Number(value) < 0)) problems.push('The value must be a number, not negative')
  if (frequency && !Number(value)) problems.push('Enter the value to bill it on a plan')
  if (frequency && frequency !== 'ONE_TIME' && !end) problems.push('A recurring billing plan needs an end date')
  const r = Number(remind)
  if (remind.trim() === '' || Number.isNaN(r) || r < 0 || r > 365) problems.push('The reminder comes 0 to 365 days before the end')
  if (notice.trim() !== '' && (Number.isNaN(Number(notice)) || Number(notice) < 0)) problems.push('The notice period is a number of days')
  if (gstin.trim() && !GSTIN.test(gstin.trim().toUpperCase())) problems.push('A GSTIN is 15 letters and digits, starting with the state’s two digits')
  const numBad = editing ? null : choiceProblem(num, 'CONTRACT')
  if (numBad) problems.push(numBad)

  const save = useMutation({
    mutationFn: () => {
      const body: ContractInput = {
        title: title.trim(), type, partyType, partyId: fromList ? party?.id ?? null : null, partyName: fromList ? party?.name ?? null : partyName.trim(),
        partyGstin: gstin.trim() ? gstin.trim().toUpperCase() : null, startDate: start, endDate: end || null,
        renewalReminderDays: Number(remind), autoRenew, noticePeriodDays: notice.trim() === '' ? null : Number(notice),
        contractValue: value.trim() === '' ? null : Number(value), currency: currency.trim().toUpperCase() || 'INR', billingFrequency: frequency || null,
        paymentTerms: paymentTerms.trim() || null, description: description.trim() || null, keyTerms: keyTerms.trim() || null, ownerId: owner?.id ?? null,
        ...(!editing ? numberBody(num) : {}),
      }
      return editing ? contractsApi.update(contract!.id, body) : contractsApi.create(body)
    },
    onSuccess: c => { toast.success(editing ? 'Contract saved' : `Contract ${c.contractNumber ?? ''} created as a draft`); onSaved(c) },
    onError: e => toast.error(apiError(e, 'The contract could not be saved')),
  })

  return (
    <Modal open onClose={onClose} size="lg" title={editing ? `Edit ${contract!.contractNumber ?? 'contract'}` : 'New contract'}
      subtitle={editing ? contract!.title : 'Saved as a draft — send it for review or make it active once signed'}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!problems.length) save.mutate() }} data-testid="contract-form">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2"><label className="label label-required" htmlFor="cf-title">Title</label>
            <input id="cf-title" className="input h-10" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} autoFocus
              placeholder="e.g. Annual maintenance — 3 lifts" /></div>
          <div><label className="label" htmlFor="cf-type">Kind</label>
            <select id="cf-type" className="input h-10" value={type} onChange={e => setType(e.target.value as ContractType)}>
              {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
          {!editing && <DocumentNumberField id="cf-number" label="Contract number" type="CONTRACT" value={num} onChange={setNum} />}
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>With</legend>
          <div className="flex flex-wrap gap-1 p-1 rounded-xl w-fit" role="radiogroup" aria-label="The other party" style={{ border: '1px solid var(--border)' }}>
            {PARTIES.map(p => (
              <button key={p.value} type="button" role="radio" aria-checked={partyType === p.value} className="px-3 h-8 rounded-lg text-sm"
                style={{ background: partyType === p.value ? 'var(--gold-muted)' : 'transparent', fontWeight: partyType === p.value ? 600 : 400 }}
                onClick={() => { setPartyType(p.value); setParty(null); setTyped(false) }}>{p.label}</button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              {fromList ? (
                <SearchPicker<ContractParty> label={partyType === 'CUSTOMER' ? 'Customer' : 'Supplier'} required chosen={party}
                  onChange={c => { setParty(c); if (c?.gstin) setGstin(c.gstin) }} queryKey={`contract-${partyType}`} testId="cf-party"
                  search={q => contractsApi.parties(partyType as 'CUSTOMER' | 'VENDOR', q)} title={c => c.name} sub={c => [c.gstin, c.city].filter(Boolean).join(' · ')}
                  placeholder="Name, phone or GSTIN" />
              ) : (
                <div><label className="label label-required" htmlFor="cf-party-name">Name</label>
                  <input id="cf-party-name" className="input h-10" value={partyName} onChange={e => setPartyName(e.target.value)} maxLength={200} /></div>
              )}
              {listed && <button type="button" className="text-xs underline mt-1" style={{ color: 'var(--text-muted)' }} onClick={() => { setTyped(t => !t); setParty(null) }}>
                {typed ? 'Choose from the list' : `Not in the ${partyType === 'CUSTOMER' ? 'customer' : 'supplier'} list`}</button>}
            </div>
            <div><label className="label" htmlFor="cf-gstin">Their GSTIN</label>
              <input id="cf-gstin" className="input h-10 font-mono" value={gstin} onChange={e => setGstin(e.target.value.toUpperCase())} maxLength={15} /></div>
          </div>
        </fieldset>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div><label className="label label-required" htmlFor="cf-start">Starts</label>
            <input id="cf-start" type="date" className="input h-10" value={start} onChange={e => setStart(e.target.value)} /></div>
          <div><label className="label" htmlFor="cf-end">Ends</label>
            <input id="cf-end" type="date" className="input h-10" value={end} min={start || undefined} onChange={e => setEnd(e.target.value)} /></div>
          <div><label className="label" htmlFor="cf-remind">Remind before (days)</label>
            <input id="cf-remind" type="number" min="0" max="365" className="input h-10" value={remind} onChange={e => setRemind(e.target.value)} /></div>
          <div><label className="label" htmlFor="cf-notice">Notice period (days)</label>
            <input id="cf-notice" type="number" min="0" className="input h-10" value={notice} onChange={e => setNotice(e.target.value)} placeholder="None" /></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={autoRenew} onChange={e => setAutoRenew(e.target.checked)} data-testid="cf-auto" />
          Renews by itself for the same term when it ends, unless ended first</label>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="col-span-2 sm:col-span-1"><label className="label" htmlFor="cf-value">Value (before GST)</label>
            <input id="cf-value" type="number" min="0" step="0.01" inputMode="decimal" className="input h-10" value={value} onChange={e => setValue(e.target.value)} /></div>
          <div><label className="label" htmlFor="cf-cur">Currency</label>
            <input id="cf-cur" className="input h-10 uppercase" value={currency} maxLength={3} onChange={e => setCurrency(e.target.value.toUpperCase())} /></div>
          <div className="col-span-2"><label className="label" htmlFor="cf-freq">Billed</label>
            <select id="cf-freq" className="input h-10" value={frequency} onChange={e => setFrequency(e.target.value as BillingFrequency | '')} data-testid="cf-freq">
              {FREQUENCIES.map(f => <option key={f.value || 'none'} value={f.value}>{f.label}</option>)}</select></div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchPicker<ProjectChoice> label="Looked after by" chosen={owner} onChange={setOwner} queryKey="contract-people" testId="cf-owner"
            search={contractsApi.people} title={c => c.name} sub={c => c.sub} placeholder={editing ? 'Name or email' : 'You, unless someone else is chosen'} />
          <div><label className="label" htmlFor="cf-pay">Payment terms</label>
            <input id="cf-pay" className="input h-10" value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} maxLength={2000} placeholder="e.g. Quarterly in advance, 15 days" /></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="label" htmlFor="cf-key">Key terms</label>
            <textarea id="cf-key" className="input" rows={3} value={keyTerms} onChange={e => setKeyTerms(e.target.value)} maxLength={10000}
              placeholder="Service levels, penalties, exclusions, escalation" /></div>
          <div><label className="label" htmlFor="cf-desc">Notes</label>
            <textarea id="cf-desc" className="input" rows={3} value={description} onChange={e => setDescription(e.target.value)} maxLength={10000} /></div>
        </div>

        {problems.length > 0 && title.trim() !== '' && (
          <ul className="text-xs space-y-0.5" style={{ color: 'var(--danger-text, #b91c1c)' }}>{problems.map(p => <li key={p}>{p}</li>)}</ul>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary h-10" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary h-10" disabled={problems.length > 0 || save.isPending} data-testid="contract-save">
            {save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create the contract'}</button>
        </div>
      </form>
    </Modal>
  )
}

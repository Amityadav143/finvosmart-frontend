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
import { ExtraFields, useExtraFields } from '@/components/industry/ExtraFields'
import { projectsApi } from '@/lib/api/projects'
import { apiError } from '@/lib/apiError'
import type { ProjectChoice, ProjectDetail, ProjectInput } from '@/types/projects'

const num = (s: string) => (s.trim() === '' ? null : Number(s))
const str = (n?: number | null) => (n == null ? '' : String(n))

/**
 * A project's details, new or changed: the client (from the customer list, or typed), the manager and the contract it is
 * done under, the dates and planned hours, and — for those who see the money — the contract value, budget and rates.
 */
export function ProjectForm({ project, one, values, onClose, onSaved }: {
  project?: ProjectDetail | null; one: string; values: boolean; onClose: () => void; onSaved: (p: ProjectDetail) => void
}) {
  const editing = !!project
  const extra = useExtraFields('PROJECT', project?.id ?? null)
  const [name, setName] = useState(project?.name ?? '')
  const [code, setCode] = useState(project?.projectCode ?? '')
  const [status, setStatus] = useState<'PLANNING' | 'ACTIVE'>('PLANNING')
  const [customer, setCustomer] = useState<ProjectChoice | null>(project?.customerId ? { id: project.customerId, name: project.customerName ?? '' } : null)
  const [typedClient, setTypedClient] = useState(!project?.customerId && !!project?.customerName)
  const [clientName, setClientName] = useState(!project?.customerId ? project?.customerName ?? '' : '')
  const [manager, setManager] = useState<ProjectChoice | null>(project?.projectManagerId ? { id: project.projectManagerId, name: project.managerName ?? '' } : null)
  const [contract, setContract] = useState<ProjectChoice | null>(project?.contractId
    ? { id: project.contractId, name: [project.contractNumber, project.contractTitle].filter(Boolean).join(' · ') } : null)
  const [start, setStart] = useState(project?.startDate ?? '')
  const [end, setEnd] = useState(project?.endDate ?? '')
  const [hours, setHours] = useState(str(project?.estimatedHours))
  const [value, setValue] = useState(str(project?.contractValue))
  const [budget, setBudget] = useState(str(project?.budgetAmount))
  const [billingRate, setBillingRate] = useState(str(project?.billingRate))
  const [costRate, setCostRate] = useState(str(project?.costRate))
  const [description, setDescription] = useState(project?.description ?? '')

  const problems: string[] = []
  if (!name.trim()) problems.push(`Enter the ${one.toLowerCase()}'s name`)
  if (start && end && end < start) problems.push('The end date must be on or after the start date')
  for (const [v, what] of [[value, 'The contract value'], [budget, 'The budget'], [hours, 'The estimated hours'], [billingRate, 'The billing rate'], [costRate, 'The cost per hour']] as const)
    if (v.trim() !== '' && (Number.isNaN(Number(v)) || Number(v) < 0)) problems.push(`${what} must be a number, not negative`)

  const save = useMutation({
    mutationFn: async () => {
      const xp = extra.problem(); if (xp) throw new Error(xp)
      const body: ProjectInput = {
        name: name.trim(), projectCode: code.trim() || null, description: description.trim() || null,
        customerId: !typedClient ? customer?.id ?? null : null, customerName: typedClient ? clientName.trim() || null : customer?.name ?? null,
        projectManagerId: manager?.id ?? null, contractId: contract?.id ?? null,
        startDate: start || null, endDate: end || null, estimatedHours: num(hours), contractValue: num(value),
        ...(values ? { budgetAmount: num(budget), billingRate: num(billingRate), costRate: num(costRate) } : {}),
        ...(editing ? {} : { status }),
      }
      const saved = editing ? await projectsApi.update(project!.id, body) : await projectsApi.create(body)
      const warn = await extra.save(saved.id)
      return { saved, warn }
    },
    onSuccess: ({ saved, warn }) => {
      toast.success(editing ? `${one} saved` : `${one} ${saved.projectCode} created`)
      if (warn) toast.error(`Saved, but not the extra details: ${warn}`)
      onSaved(saved)
    },
    onError: (e: any) => toast.error(e instanceof Error && !(e as any).response ? e.message : apiError(e, `The ${one.toLowerCase()} could not be saved`)),
  })

  return (
    <Modal open onClose={onClose} size="lg" title={editing ? `Edit ${project!.projectCode}` : `New ${one.toLowerCase()}`}
      subtitle={editing ? project!.name : 'Its client, schedule, budget and the people on it — milestones and time come next'}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!problems.length) save.mutate() }} data-testid="project-form">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="label label-required" htmlFor="pf-name">{one} name</label>
            <input id="pf-name" className="input h-10" value={name} onChange={e => setName(e.target.value)} maxLength={200} autoFocus
              placeholder="e.g. Rooftop solar 40 kW — Kapoor Residency" />
          </div>
          <div>
            <label className="label" htmlFor="pf-code">Code</label>
            <input id="pf-code" className="input h-10 font-mono" value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={20}
              placeholder={editing ? '' : 'Next PRJ- number'} />
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Client</legend>
          {!typedClient ? (
            <SearchPicker<ProjectChoice> label="Customer" chosen={customer} onChange={setCustomer} queryKey="project-customers" testId="pf-customer"
              search={projectsApi.customers} title={c => c.name} sub={c => c.sub} placeholder="Name, phone or GSTIN" />
          ) : (
            <div><label className="label" htmlFor="pf-client">Client's name</label>
              <input id="pf-client" className="input h-10" value={clientName} onChange={e => setClientName(e.target.value)} maxLength={200} /></div>
          )}
          <button type="button" className="text-xs underline" style={{ color: 'var(--text-muted)' }} onClick={() => { setTypedClient(t => !t); setCustomer(null) }}>
            {typedClient ? 'Choose from the customer list' : 'Internal work, or a client not in the customer list'}</button>
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchPicker<ProjectChoice> label="Project manager" chosen={manager} onChange={setManager} queryKey="project-people" testId="pf-manager"
            search={projectsApi.people} title={c => c.name} sub={c => c.sub} placeholder="Name or email" />
          <SearchPicker<ProjectChoice> label="Under contract" chosen={contract} onChange={setContract} queryKey="project-contracts" testId="pf-contract"
            search={projectsApi.contracts} title={c => c.name} sub={c => c.sub} placeholder="Contract number, title or party" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div><label className="label" htmlFor="pf-start">Start</label>
            <input id="pf-start" type="date" className="input h-10" value={start} onChange={e => setStart(e.target.value)} /></div>
          <div><label className="label" htmlFor="pf-end">End</label>
            <input id="pf-end" type="date" className="input h-10" value={end} min={start || undefined} onChange={e => setEnd(e.target.value)} /></div>
          <div><label className="label" htmlFor="pf-hours">Estimated hours</label>
            <input id="pf-hours" type="number" min="0" step="0.5" inputMode="decimal" className="input h-10" value={hours} onChange={e => setHours(e.target.value)} /></div>
          {!editing && (
            <div><label className="label" htmlFor="pf-status">Starts as</label>
              <select id="pf-status" className="input h-10" value={status} onChange={e => setStatus(e.target.value as 'PLANNING' | 'ACTIVE')}>
                <option value="PLANNING">Planning</option><option value="ACTIVE">Active — work has begun</option>
              </select></div>
          )}
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Money (before GST)</legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><label className="label" htmlFor="pf-value">Contract value ₹</label>
              <input id="pf-value" type="number" min="0" step="0.01" inputMode="decimal" className="input h-10" value={value} onChange={e => setValue(e.target.value)} /></div>
            {values && <>
              <div><label className="label" htmlFor="pf-budget">Budget (planned cost) ₹</label>
                <input id="pf-budget" type="number" min="0" step="0.01" inputMode="decimal" className="input h-10" value={budget} onChange={e => setBudget(e.target.value)} /></div>
              <div><label className="label" htmlFor="pf-billing">Billing rate ₹/hour</label>
                <input id="pf-billing" type="number" min="0" step="0.01" inputMode="decimal" className="input h-10" value={billingRate} onChange={e => setBillingRate(e.target.value)} /></div>
              <div><label className="label" htmlFor="pf-cost">Cost per hour ₹</label>
                <input id="pf-cost" type="number" min="0" step="0.01" inputMode="decimal" className="input h-10" value={costRate} onChange={e => setCostRate(e.target.value)} /></div>
            </>}
          </div>
          {values && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            The billing rate prices billable hours for an invoice; the cost per hour counts approved hours in the project’s costs.</p>}
        </fieldset>

        <div><label className="label" htmlFor="pf-desc">Description</label>
          <textarea id="pf-desc" className="input" rows={3} value={description} onChange={e => setDescription(e.target.value)} maxLength={5000}
            placeholder="Scope, site address, anything the team should know" /></div>

        {extra.fields.length > 0 && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><ExtraFields state={extra} /></div>}

        {problems.length > 0 && name.trim() !== '' && (
          <ul className="text-xs space-y-0.5" style={{ color: 'var(--danger-text, #b91c1c)' }}>{problems.map(p => <li key={p}>{p}</li>)}</ul>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary h-10" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary h-10" disabled={problems.length > 0 || save.isPending || extra.loading} data-testid="project-save">
            {save.isPending ? 'Saving…' : editing ? 'Save changes' : `Create ${one.toLowerCase()}`}</button>
        </div>
      </form>
    </Modal>
  )
}

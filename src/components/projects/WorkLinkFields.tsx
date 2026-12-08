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

import { useId } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Briefcase } from 'lucide-react'
import { projectsApi } from '@/lib/api/projects'
import { contractsApi } from '@/lib/api/contracts'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { usePlanFeature } from '@/lib/hooks/useSubscription'

/** The project (and milestone) and contract a document is for. */
export interface WorkLink { projectId: string | null; milestoneId: string | null; contractId: string | null }

export const NO_LINK: WorkLink = { projectId: null, milestoneId: null, contractId: null }

/**
 * Which project (and, on an invoice, which milestone of it is billed) and which contract the document is for. Shown only
 * when the company has projects or contracts this person may see; the party's own come first (a project for another
 * customer, or a contract with someone else, is said to be wrong before the server refuses it). Not on a plan without
 * projects and contracts (Essentials): a link the document already has is kept as it is.
 */
export function WorkLinkFields({ side, partyId, value, onChange, milestones = true }: {
  side: 'invoice' | 'bill'; partyId?: string | null; value: WorkLink; onChange: (v: WorkLink) => void
  /** an invoice can bill a milestone of the project; a recurring schedule's invoices can't (a milestone is billed once) */
  milestones?: boolean
}) {
  const uid = useId()
  const { canAny } = usePermissions()
  const plan = usePlanFeature('PROJECTS')
  const onPlan = plan.allowed && !plan.loading
  const seesProjects = onPlan && canAny('PROJECT_VIEW', 'PROJECT_CREATE', 'PROJECT_EDIT', 'PROJECT_MANAGE')
  const seesContracts = onPlan && canAny('CONTRACT_VIEW', 'CONTRACT_MANAGE', 'SETTINGS_COMPANY', 'FINANCE_VIEW', 'PROCUREMENT_VIEW')
  const projects = useQuery({ queryKey: ['project-options', value.projectId ?? ''], queryFn: () => projectsApi.options(value.projectId),
    enabled: seesProjects, staleTime: 60_000, retry: false })
  const contracts = useQuery({ queryKey: ['contract-options', side, value.contractId ?? ''],
    queryFn: () => contractsApi.options(side === 'invoice' ? 'CUSTOMER' : 'VENDOR', value.contractId), enabled: seesContracts, staleTime: 60_000, retry: false })
  const allP = projects.data ?? [], allC = contracts.data ?? []
  // the party's own (and those for anyone) first; those for someone else after
  const mine = (owner?: string | null) => !partyId || !owner || owner === partyId
  const pList = [...allP.filter(p => side === 'bill' || mine(p.customerId)), ...(side === 'invoice' ? allP.filter(p => !mine(p.customerId) && p.id === value.projectId) : [])]
  const cList = [...allC.filter(c => mine(c.partyId)), ...allC.filter(c => !mine(c.partyId) && c.id === value.contractId)]
  if (!onPlan || (!pList.length && !cList.length && !value.projectId && !value.contractId)) return null
  const project = allP.find(p => p.id === value.projectId)
  const contract = allC.find(c => c.id === value.contractId)
  const wrongProject = side === 'invoice' && project && !mine(project.customerId)
  const wrongContract = contract && !mine(contract.partyId)
  return (
    <div className="card" data-testid="work-links">
      <p className="font-semibold text-sm flex items-center gap-1.5 mb-2"><Briefcase size={14} aria-hidden />For a project or contract
        <span className="font-normal" style={{ color: 'var(--text-muted)' }}>— {side === 'invoice' ? 'counts in what it has billed' : 'counts in its costs'}</span></p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(pList.length > 0 || value.projectId) && (
          <div><label className="label" htmlFor={`${uid}-p`}>Project</label>
            <select id={`${uid}-p`} className="input h-9 text-sm" value={value.projectId ?? ''} data-testid="link-project"
              onChange={e => onChange({ ...value, projectId: e.target.value || null, milestoneId: null })}>
              <option value="">None</option>
              {pList.map(p => <option key={p.id} value={p.id}>{p.name} ({p.projectCode}){p.status === 'COMPLETED' || p.status === 'CANCELLED' ? ' — closed' : ''}</option>)}
              {value.projectId && !project && <option value={value.projectId}>The project already chosen</option>}
            </select>
            {wrongProject && <p className="text-xs mt-1" style={{ color: '#b91c1c' }}>This project is for {project!.customerName ?? 'another customer'}.</p>}
          </div>
        )}
        {side === 'invoice' && milestones && project && project.milestones.length > 0 && (
          <div><label className="label" htmlFor={`${uid}-m`}>Milestone billed</label>
            <select id={`${uid}-m`} className="input h-9 text-sm" value={value.milestoneId ?? ''} data-testid="link-milestone"
              onChange={e => onChange({ ...value, milestoneId: e.target.value || null })}>
              <option value="">None in particular</option>
              {project.milestones.map(m => <option key={m.id} value={m.id}>{m.title}{m.status === 'DONE' ? ' (done)' : ''}</option>)}
            </select></div>
        )}
        {(cList.length > 0 || value.contractId) && (
          <div><label className="label" htmlFor={`${uid}-c`}>Contract</label>
            <select id={`${uid}-c`} className="input h-9 text-sm" value={value.contractId ?? ''} data-testid="link-contract"
              onChange={e => onChange({ ...value, contractId: e.target.value || null })}>
              <option value="">None</option>
              {cList.map(c => <option key={c.id} value={c.id}>{c.contractNumber ? `${c.contractNumber} · ` : ''}{c.title}{c.partyId ? '' : ` — ${c.partyName}`}</option>)}
              {value.contractId && !contract && <option value={value.contractId}>The contract already chosen</option>}
            </select>
            {wrongContract && <p className="text-xs mt-1" style={{ color: '#b91c1c' }}>This contract is with {contract!.partyName}.</p>}
          </div>
        )}
      </div>
    </div>
  )
}

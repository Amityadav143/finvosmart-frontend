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
import { projectsApi } from '@/lib/api/projects'
import { apiError } from '@/lib/apiError'
import type { MilestoneStatus, ProjectChoice, ProjectDetail, ProjectMilestone } from '@/types/projects'

/** A milestone, new or changed: what is to be done, who looks after it, by when, and the amount billed for it (before GST). */
export function MilestoneModal({ projectId, milestone, values, onClose, onSaved }: {
  projectId: string; milestone?: ProjectMilestone | null; values: boolean; onClose: () => void; onSaved: (p: ProjectDetail) => void
}) {
  const editing = !!milestone
  const [title, setTitle] = useState(milestone?.title ?? '')
  const [description, setDescription] = useState(milestone?.description ?? '')
  const [owner, setOwner] = useState<ProjectChoice | null>(milestone?.ownerId ? { id: milestone.ownerId, name: milestone.ownerName ?? '' } : null)
  const [due, setDue] = useState(milestone?.dueDate ?? '')
  const [amount, setAmount] = useState(milestone?.amount != null ? String(milestone.amount) : '')
  const [status, setStatus] = useState<MilestoneStatus>(milestone?.status ?? 'PENDING')
  const bad = !title.trim() ? 'Enter what the milestone is' : amount.trim() !== '' && (Number.isNaN(Number(amount)) || Number(amount) < 0) ? 'The amount must be a number, not negative' : null

  const save = useMutation({
    mutationFn: () => {
      const body = { title: title.trim(), description: description.trim() || null, ownerId: owner?.id ?? null, dueDate: due || null, status,
        ...(values ? { amount: amount.trim() === '' ? null : Number(amount) } : {}) }
      return editing ? projectsApi.updateMilestone(projectId, milestone!.id, body) : projectsApi.addMilestone(projectId, body)
    },
    onSuccess: p => { toast.success(editing ? 'Milestone saved' : 'Milestone added'); onSaved(p) },
    onError: e => toast.error(apiError(e, 'The milestone could not be saved')),
  })

  return (
    <Modal open onClose={onClose} title={editing ? 'Edit milestone' : 'Add a milestone'} subtitle="A stage of the work — billed when it is done, if it has an amount">
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (!bad) save.mutate() }} data-testid="milestone-form">
        <div><label className="label label-required" htmlFor="ms-title">Milestone</label>
          <input id="ms-title" className="input h-10" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} autoFocus
            placeholder="e.g. Design approval, Structure, Commissioning" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="ms-due">Due</label>
            <input id="ms-due" type="date" className="input h-10" value={due} onChange={e => setDue(e.target.value)} /></div>
          <div><label className="label" htmlFor="ms-status">Status</label>
            <select id="ms-status" className="input h-10" value={status} onChange={e => setStatus(e.target.value as MilestoneStatus)}>
              <option value="PENDING">To do</option><option value="IN_PROGRESS">In progress</option><option value="DONE">Done</option>
            </select></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchPicker<ProjectChoice> label="Looked after by" chosen={owner} onChange={setOwner} queryKey="project-people" testId="ms-owner"
            search={projectsApi.people} title={c => c.name} sub={c => c.sub} placeholder="Name or email" />
          {values && <div><label className="label" htmlFor="ms-amount">Billed for it ₹ (before GST)</label>
            <input id="ms-amount" type="number" min="0" step="0.01" inputMode="decimal" className="input h-10" value={amount}
              onChange={e => setAmount(e.target.value)} placeholder="Leave empty if not billed" /></div>}
        </div>
        <div><label className="label" htmlFor="ms-desc">Note</label>
          <textarea id="ms-desc" className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} maxLength={1000} /></div>
        {bad && title.trim() !== '' && <p className="text-xs" style={{ color: 'var(--danger-text, #b91c1c)' }}>{bad}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary h-10" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary h-10" disabled={!!bad || save.isPending} data-testid="milestone-save">{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}

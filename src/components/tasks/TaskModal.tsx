'use client'
/*
 * FINVOSMART — India's Business Operating System
 *
 * Copyright (c) 2025-2026 Navgrow Engineering Service Pvt. Ltd.
 * CIN: U29302WB2025PTC281015
 *
 * All rights reserved. This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this file,
 * via any medium, is strictly prohibited without prior written permission.
 */

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { apiError } from '@/lib/apiError'
import { formatDate } from '@/lib/utils'
import { LINK_LABELS, PRIORITIES, TASK_COLUMNS, tasksApi, type Task, type TaskBody, type TaskLink, type TaskStatus } from '@/lib/api/tasks'

/**
 * Adding or changing a task: what, who, when, how urgent, its notes, and what it's about (fixed when it is opened from
 * a lead, a customer or a project). Someone who can't change the task sees it read-only.
 */
export function TaskModal({ task, link, people, me, manages, onClose, onSaved }: {
  task: Task | 'new'
  /** What a new task is about, when opened from a record. */
  link?: { kind: TaskLink; id: string; label: string }
  people: { id: string; name: string }[]
  me: string
  manages: boolean
  onClose: () => void
  onSaved: (t: Task | null) => void
}) {
  const editing = task !== 'new'
  const t = editing ? task : null
  const [f, setF] = useState({
    title: t?.title ?? '', notes: t?.notes ?? '', status: (t?.status ?? 'TODO') as TaskStatus, priority: t?.priority ?? 'NORMAL',
    assigneeId: t ? (t.assigneeId ?? '') : me, due: t?.due ?? '',
  })
  const canEdit = !t || t.canChange
  const save = useMutation({
    mutationFn: () => {
      const body: TaskBody = { title: f.title, notes: f.notes, priority: f.priority as any, assigneeId: f.assigneeId, due: f.due }
      if (!editing) {
        body.status = f.status
        if (link) { body.linkKind = link.kind; body.linkId = link.id }
        if (!f.assigneeId) delete body.assigneeId
        if (!f.due) delete body.due
        return tasksApi.create(body)
      }
      return tasksApi.update(t!.id, body)
    },
    onSuccess: r => { toast.success(editing ? 'Task saved' : 'Task added'); onSaved(r) },
    onError: (e: any) => toast.error(apiError(e, "Couldn't save the task")),
  })
  const remove = useMutation({
    mutationFn: () => tasksApi.remove(t!.id),
    onSuccess: () => { toast.success('Task removed'); onSaved(null) },
    onError: (e: any) => toast.error(apiError(e, "Couldn't remove the task")),
  })
  const problem = !f.title.trim() ? 'Say what the task is.' : f.title.trim().length > 200 ? 'Keep the title under 200 characters.' : null
  const about = t?.linkKind ? { kind: t.linkKind, label: t.linkLabel ?? LINK_LABELS[t.linkKind], path: t.linkPath } : link ? { kind: link.kind, label: link.label, path: null } : null
  return (
    <Modal open onClose={onClose} title={editing ? (canEdit ? 'Task' : t!.title) : 'New task'} size="md"
      subtitle={about ? `${LINK_LABELS[about.kind as TaskLink]}: ${about.label}` : 'For the team'}>
      <form className="space-y-3" data-testid="task-form" onSubmit={e => { e.preventDefault(); if (!problem && canEdit) save.mutate() }}>
        <div><label className="label label-required" htmlFor="task-title">What needs doing</label>
          <input id="task-title" className="input h-10" value={f.title} maxLength={200} autoFocus disabled={!canEdit}
            onChange={e => setF(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Call back about the quotation" /></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="label" htmlFor="task-assignee">Who</label>
            <select id="task-assignee" className="input h-10" value={f.assigneeId} disabled={!canEdit}
              onChange={e => setF(p => ({ ...p, assigneeId: e.target.value }))}>
              <option value="">The team (nobody yet)</option>
              {people.filter(p => manages || p.id === me || p.id === t?.assigneeId).map(p => <option key={p.id} value={p.id}>{p.id === me ? `${p.name} (me)` : p.name}</option>)}
            </select></div>
          <div><label className="label" htmlFor="task-due">Due</label>
            <input id="task-due" type="date" className="input h-10" value={f.due} disabled={!canEdit} onChange={e => setF(p => ({ ...p, due: e.target.value }))} /></div>
          <div><label className="label" htmlFor="task-priority">Priority</label>
            <select id="task-priority" className="input h-10" value={f.priority} disabled={!canEdit} onChange={e => setF(p => ({ ...p, priority: e.target.value as any }))}>
              {PRIORITIES.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select></div>
          {!editing && <div><label className="label" htmlFor="task-status">Column</label>
            <select id="task-status" className="input h-10" value={f.status} onChange={e => setF(p => ({ ...p, status: e.target.value as TaskStatus }))}>
              {TASK_COLUMNS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select></div>}
        </div>
        <div><label className="label" htmlFor="task-notes">Notes</label>
          <textarea id="task-notes" className="input resize-none" rows={3} maxLength={4000} value={f.notes} disabled={!canEdit}
            onChange={e => setF(p => ({ ...p, notes: e.target.value }))} /></div>
        {about?.path && <p className="text-sm"><Link className="underline" href={about.path}>Open the {LINK_LABELS[about.kind as TaskLink].toLowerCase()}: {about.label}</Link></p>}
        {t && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Added {t.createdAt ? formatDate(t.createdAt) : ''}{t.creator ? ` by ${t.creator}` : ''}
          {t.doneAt ? ` · done ${formatDate(t.doneAt)}` : ''}</p>}
        <div className="flex items-center justify-between gap-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
          <div>{editing && canEdit && <button type="button" className="btn-secondary h-9 text-sm" data-testid="task-delete" disabled={remove.isPending}
            onClick={() => { if (window.confirm('Remove this task?')) remove.mutate() }}><Trash2 className="w-4 h-4" aria-hidden />Remove</button>}</div>
          <div className="flex items-center gap-2">
            {problem && f.title && <span className="text-xs" style={{ color: '#dc2626' }}>{problem}</span>}
            <button type="button" className="btn-secondary h-9" onClick={onClose}>Close</button>
            {canEdit && <button type="submit" className="btn-primary h-9" data-testid="task-save" disabled={!!problem || save.isPending}>
              {save.isPending ? 'Saving…' : editing ? 'Save' : 'Add task'}</button>}
          </div>
        </div>
      </form>
    </Modal>
  )
}

/** A record's tasks (a lead's, a customer's, a project's): open ones first, ticked off in place, one added from here. */
export function RecordTasks({ kind, id, label }: { kind: TaskLink; id: string; label: string }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['tasks', 'record', kind, id], queryFn: () => tasksApi.board({ linkKind: kind, linkId: id }) })
  const [open, setOpen] = useState<Task | 'new' | null>(null)
  const refresh = () => { qc.invalidateQueries({ queryKey: ['tasks'] }); qc.invalidateQueries({ queryKey: ['crm-board'] }) }
  const tick = useMutation({
    mutationFn: (t: Task) => tasksApi.move(t.id, t.status === 'DONE' ? 'TODO' : 'DONE', null),
    onSuccess: refresh,
    onError: (e: any) => toast.error(apiError(e, "Couldn't change the task")),
  })
  const tasks = [...(data?.tasks ?? [])].sort((a, b) => Number(a.status === 'DONE') - Number(b.status === 'DONE'))
  return (
    <div className="space-y-2" data-testid="record-tasks">
      {isLoading ? <div className="skeleton h-10 rounded-xl" /> : tasks.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No tasks yet.</p>
      ) : tasks.map(t => (
        <div key={t.id} className="flex items-start gap-2 rounded-xl p-2" style={{ border: '1px solid var(--border)' }} data-testid="record-task">
          <button type="button" aria-label={t.status === 'DONE' ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`} disabled={!t.canChange || tick.isPending}
            onClick={() => tick.mutate(t)} className="mt-0.5">
            {t.status === 'DONE' ? <CheckCircle2 className="w-4 h-4" style={{ color: '#16a34a' }} /> : <Circle className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />}
          </button>
          <button type="button" className="flex-1 text-left" onClick={() => setOpen(t)}>
            <p className="text-sm" style={{ textDecoration: t.status === 'DONE' ? 'line-through' : 'none' }}>{t.title}</p>
            <p className="text-xs" style={{ color: t.dueText?.startsWith('Overdue') ? '#dc2626' : 'var(--text-muted)' }}>
              {[t.assignee ?? 'The team', t.dueText].filter(Boolean).join(' · ')}</p>
          </button>
        </div>
      ))}
      <button type="button" className="btn-secondary h-8 text-xs" data-testid="record-task-add" onClick={() => setOpen('new')}>
        <Plus className="w-3.5 h-3.5" aria-hidden />Add a task</button>
      {open && data && <TaskModal task={open} link={{ kind, id, label }} people={data.people} me={data.me} manages={data.manages}
        onClose={() => setOpen(null)} onSaved={() => { setOpen(null); refresh() }} />}
    </div>
  )
}

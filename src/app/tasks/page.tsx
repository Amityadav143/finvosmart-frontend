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
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { CalendarClock, Link2, Plus, Search } from 'lucide-react'
import { KanbanBoard, MoveTo } from '@/components/kanban/KanbanBoard'
import { TaskModal } from '@/components/tasks/TaskModal'
import { LINK_LABELS, PRIORITIES, TASK_COLUMNS, tasksApi, type Task, type TaskBoard, type TaskStatus } from '@/lib/api/tasks'
import { apiError } from '@/lib/apiError'
import { useUrlParams } from '@/lib/hooks/useUrlParams'
import { useDebounce } from '@/lib/hooks'

/**
 * Tasks: the team's board — to do, doing, done. Drag a task to another column or place (or use its "Move to"); open it
 * to change it. Everybody sees their own tasks and the team's unowned ones; with "See the whole team's tasks" (TASKS_VIEW)
 * everyone's; with "Manage tasks" (TASKS_MANAGE) they give tasks to others and change anyone's.
 */
export default function TasksPage() {
  const qc = useQueryClient()
  const [who, setWho] = useState('ALL')
  const [q, setQ] = useState('')
  const dq = useDebounce(q, 300)
  const [open, setOpen] = useState<Task | 'new' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  useUrlParams(p => {
    if (p.get('new') === '1') setOpen('new')
    const o = p.get('open'); if (o) setOpenId(o)
  })
  const params = { who, q: dq.trim() || undefined }
  const key = ['tasks', 'board', params]
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: key, queryFn: () => tasksApi.board(params), placeholderData: keepPreviousData })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['tasks'] }); qc.invalidateQueries({ queryKey: ['crm-board'] }) }
  const fromUrl = openId && data ? data.tasks.find(t => t.id === openId) : undefined
  const { data: fetched } = useQuery({ queryKey: ['task', openId], queryFn: () => tasksApi.get(openId!), enabled: !!openId && !!data && !fromUrl })
  const urlTask = fromUrl ?? fetched

  const move = useMutation({
    mutationFn: (m: { id: string; to: TaskStatus; afterId: string | null }) => tasksApi.move(m.id, m.to, m.afterId),
    onMutate: async m => {
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<TaskBoard>(key)
      if (before) {
        const t = before.tasks.find(x => x.id === m.id)
        if (t) {
          const rest = before.tasks.filter(x => x.id !== m.id)
          const col = rest.filter(x => x.status === m.to)
          const at = m.afterId ? rest.indexOf(col.find(x => x.id === m.afterId)!) + 1 : (col.length ? rest.indexOf(col[0]) : rest.length)
          const next = [...rest]; next.splice(Math.max(0, at), 0, { ...t, status: m.to })
          qc.setQueryData<TaskBoard>(key, { ...before, tasks: next })
        }
      }
      return { before }
    },
    onError: (e: any, _m, ctx) => { if (ctx?.before) qc.setQueryData(key, ctx.before); toast.error(apiError(e, "Couldn't move the task")) },
    onSettled: refresh,
  })

  const tasks = data?.tasks ?? []
  const columns = TASK_COLUMNS.map(c => ({
    key: c.key, title: c.label, color: c.color, cards: tasks.filter(t => t.status === c.key),
    sub: c.key === 'DONE' ? 'Done in the last 30 days' : c.key === 'TODO' ? `${tasks.filter(t => t.status !== 'DONE' && t.dueText?.startsWith('Overdue')).length} overdue` : undefined,
  }))

  return (
    <div className="space-y-5" data-testid="tasks-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {data?.seesAll ? "The team's tasks — drag one to move it along." : 'Your tasks and the team\'s unowned ones — drag one to move it along.'}</p>
        </div>
        <button type="button" className="btn-primary h-9" data-testid="task-new" onClick={() => setOpen('new')}><Plus className="w-4 h-4" aria-hidden />New task</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden />
          <input className="input h-9 pl-9 w-56" placeholder="Search tasks…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search tasks" />
        </div>
        <select className="input h-9 w-48" aria-label="Whose tasks" value={who} onChange={e => setWho(e.target.value)} data-testid="task-who">
          <option value="ALL">{data?.seesAll ? "Everyone's" : 'All I can see'}</option><option value="ME">Mine</option><option value="NONE">The team's (nobody yet)</option>
          {data?.seesAll && data.people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      {isError && (
        <div className="card flex items-center justify-between gap-3" role="alert">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Couldn&apos;t load the tasks.</p>
          <button className="btn-secondary h-8" onClick={() => refetch()}>Try again</button>
        </div>
      )}
      {isLoading && !data ? (
        <div className="flex gap-3">{TASK_COLUMNS.map(c => <div key={c.key} className="skeleton rounded-2xl" style={{ width: 272, height: 360 }} />)}</div>
      ) : data && (
        <KanbanBoard<Task> columns={columns} canMove testId="task-board" emptyText="No tasks here"
          onMove={(id, to, afterId) => {
            const t = tasks.find(x => x.id === id)
            if (t && !t.canChange) { toast.error("This task is someone else's — ask them, or someone who manages tasks, to move it."); return }
            move.mutate({ id, to: to as TaskStatus, afterId })
          }}
          renderCard={t => {
            const pr = PRIORITIES.find(p => p.key === t.priority)!
            return (
              <div className="rounded-xl p-3" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderLeft: `3px solid ${pr.color}` }}
                data-testid="task-card" data-task={t.title}>
                <button type="button" className="text-sm font-medium text-left hover:underline w-full" onClick={() => setOpen(t)} aria-label={`Open ${t.title}`}
                  style={{ textDecoration: t.status === 'DONE' ? 'line-through' : undefined }}>{t.title}</button>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px]">
                  {t.priority !== 'NORMAL' && <span className="px-1.5 py-0.5 rounded" style={{ background: `${pr.color}1a`, color: pr.color }}>{pr.label}</span>}
                  {t.dueText && <span className="flex items-center gap-1" style={{ color: t.dueText.startsWith('Overdue') || t.dueText === 'Due today' ? '#dc2626' : 'var(--text-muted)' }}>
                    <CalendarClock className="w-3 h-3" aria-hidden />{t.dueText}</span>}
                </div>
                {t.linkKind && (t.linkPath ? <Link href={t.linkPath} className="text-[11px] mt-1 flex items-center gap-1 underline truncate" style={{ color: 'var(--text-secondary)' }}>
                  <Link2 className="w-3 h-3" aria-hidden />{LINK_LABELS[t.linkKind]}: {t.linkLabel ?? 'open'}</Link> : null)}
                <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>{t.assignee ?? 'The team'}</p>
                <MoveTo columns={TASK_COLUMNS.map(c => ({ key: c.key, title: c.label }))} current={t.status} disabled={!t.canChange || move.isPending}
                  label={`Column for ${t.title}`} onMove={to => move.mutate({ id: t.id, to: to as TaskStatus, afterId: null })} />
              </div>
            )
          }} />
      )}
      {(open || urlTask) && data && <TaskModal task={open ?? urlTask!} people={data.people} me={data.me} manages={data.manages}
        onClose={() => { setOpen(null); setOpenId(null) }} onSaved={() => { setOpen(null); setOpenId(null); refresh() }} />}
    </div>
  )
}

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

import { useRef, useState } from 'react'

/** One column of a board: its cards in order, top to bottom. */
export interface KanbanColumn<T> {
  key: string
  title: string
  color: string
  /** The column's count (all its cards, also those not shown). */
  count?: number
  /** A line under the title: a total value, a limit… */
  sub?: React.ReactNode
  cards: T[]
  /** Shown under the cards (e.g. "and 40 more"). */
  footer?: React.ReactNode
}

/**
 * A board of columns whose cards are dragged between and within columns (the leads pipeline, the tasks board, the
 * console's enquiries). Dropping a card says where: the column, and the card it now sits under (none: the top). Cards
 * can also be moved without a mouse — each card's own "Move to" choice calls onMove the same way — so a phone, a
 * keyboard or a screen reader moves them too.
 */
export function KanbanBoard<T extends { id: string }>({ columns, renderCard, onMove, canMove, testId = 'kanban', emptyText = 'Nothing here' }: {
  columns: KanbanColumn<T>[]
  renderCard: (card: T, column: KanbanColumn<T>) => React.ReactNode
  /** A card dropped: its id, the column it went to, the card above it there (null: the top), and where it came from. */
  onMove: (id: string, to: string, afterId: string | null, from: string) => void
  canMove: boolean
  testId?: string
  emptyText?: string
}) {
  const [drag, setDrag] = useState<{ id: string; from: string } | null>(null)
  const [over, setOver] = useState<{ col: string; index: number } | null>(null)
  const bodies = useRef<Record<string, HTMLDivElement | null>>({})

  /** Where in a column the pointer is: the index of the card the dragged one would go before. */
  const indexAt = (col: string, clientY: number) => {
    const body = bodies.current[col]
    if (!body) return 0
    const cards = Array.from(body.querySelectorAll<HTMLElement>('[data-kanban-card]')).filter(el => el.dataset.kanbanCard !== drag?.id)
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i].getBoundingClientRect()
      if (clientY < r.top + r.height / 2) return i
    }
    return cards.length
  }

  const drop = (col: KanbanColumn<T>, clientY: number) => {
    if (!drag) return
    const index = indexAt(col.key, clientY)
    const others = col.cards.filter(c => c.id !== drag.id)
    const afterId = index === 0 ? null : others[index - 1]?.id ?? null
    const stayed = drag.from === col.key && (() => {
      const before = col.cards.findIndex(c => c.id === drag.id)
      return before === index
    })()
    setDrag(null); setOver(null)
    if (!stayed) onMove(drag.id, col.key, afterId, drag.from)
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-4" style={{ scrollSnapType: 'x proximity' }} data-testid={testId} role="list" aria-label="Board">
      {columns.map(col => {
        const isOver = over?.col === col.key
        const shown = col.cards
        const others = shown.filter(c => c.id !== drag?.id)
        return (
          <section key={col.key} role="listitem" aria-label={`${col.title}: ${col.count ?? shown.length}`} data-column={col.key}
            className="flex-shrink-0 rounded-2xl p-2.5 flex flex-col transition-colors"
            style={{ width: 272, minHeight: 360, scrollSnapAlign: 'start', background: isOver ? `${col.color}1f` : `${col.color}0f`,
              border: `1px solid ${isOver ? col.color : `${col.color}33`}` }}>
            <header className="flex items-center justify-between gap-2 px-1 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: col.color }} aria-hidden />
                <h3 className="text-xs font-bold uppercase tracking-wide truncate" style={{ color: col.color }}>{col.title}</h3>
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: `${col.color}22`, color: col.color }}
                data-testid="kanban-count">{col.count ?? shown.length}</span>
            </header>
            {col.sub && <div className="text-xs px-1 mb-2" style={{ color: 'var(--text-muted)' }}>{col.sub}</div>}
            <div ref={el => { bodies.current[col.key] = el }} className="flex-1 space-y-2 min-h-[48px]" data-kanban-body={col.key}
              onDragOver={e => { if (!drag) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; const i = indexAt(col.key, e.clientY)
                if (over?.col !== col.key || over.index !== i) setOver({ col: col.key, index: i }) }}
              onDragLeave={e => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setOver(o => o?.col === col.key ? null : o) }}
              onDrop={e => { e.preventDefault(); drop(col, e.clientY) }}>
              {shown.length === 0 && !isOver && (
                <p className="text-xs text-center py-6 rounded-xl" style={{ color: 'var(--text-muted)', border: '1px dashed var(--border)' }}>{emptyText}</p>
              )}
              {shown.map(card => {
                const oi = others.indexOf(card)        // where it sits among the cards not being dragged (-1: the dragged one)
                return (
                  <div key={card.id}>
                    {isOver && oi >= 0 && oi === over!.index && <DropLine color={col.color} />}
                    <div data-kanban-card={card.id} draggable={canMove} aria-grabbed={drag?.id === card.id}
                      onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', card.id); setDrag({ id: card.id, from: col.key }) }}
                      onDragEnd={() => { setDrag(null); setOver(null) }}
                      className={canMove ? 'cursor-grab active:cursor-grabbing' : ''}
                      style={{ opacity: drag?.id === card.id ? 0.45 : 1, transition: 'opacity .15s' }}>
                      {renderCard(card, col)}
                    </div>
                  </div>
                )
              })}
              {isOver && over!.index >= others.length && <DropLine color={col.color} />}
            </div>
            {col.footer && <div className="pt-2 px-1">{col.footer}</div>}
          </section>
        )
      })}
    </div>
  )
}

function DropLine({ color }: { color: string }) {
  return <div className="h-1 rounded-full my-1" style={{ background: color }} data-testid="kanban-drop" aria-hidden />
}

/** A card's own "Move to" choice: the board's columns; choosing one moves the card to the top of it. */
export function MoveTo({ columns, current, onMove, disabled, label }: {
  columns: { key: string; title: string }[]; current: string; onMove: (to: string) => void; disabled?: boolean; label: string
}) {
  return (
    <select className="w-full text-xs rounded-lg px-2 py-1 mt-1 outline-none" aria-label={label} data-testid="kanban-move-to"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}
      value={current} disabled={disabled} onChange={e => { if (e.target.value !== current) onMove(e.target.value) }}
      onClick={e => e.stopPropagation()}>
      {columns.map(c => <option key={c.key} value={c.key}>{c.key === current ? c.title : `Move to ${c.title}`}</option>)}
    </select>
  )
}

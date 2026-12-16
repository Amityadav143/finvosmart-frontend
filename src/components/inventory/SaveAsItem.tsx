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

/**
 * "Save to my items" (15 December 2026): a document line whose item isn't in the item list yet is saved to it as it was
 * typed — the name, the description, HSN/SAC, unit, GST rate and the line's rate — so the item picker offers it on every
 * document from then on, and the line is linked to it. An item of the same name already in the list is offered instead
 * of a second one. The server checks the item as it checks one added under Inventory → Items, and who may add items.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PackagePlus } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { inventoryApi } from '@/lib/api/inventory'
import { usePermissions } from '@/lib/hooks/usePermissions'
import { GST_RATE_OPTIONS } from '@/lib/money'
import { UNITS } from '@/lib/inventory'
import { apiError } from '@/lib/apiError'
import type { InventoryItem, InventoryItemInput } from '@/types'

/** What a line knows of its item, as typed. */
export interface ItemDraft {
  name: string
  description?: string | null
  hsnSacCode?: string | null
  unit?: string | null
  gstRate?: string | number | null
  /** the line's rate: the selling price on a sale, the purchase price on a purchase */
  price?: string | number | null
}

/** A line's item that can be saved: named (two letters at least), not a recurring placeholder such as "{month}". */
export function savable(name: string | undefined | null): boolean {
  const n = String(name ?? '').trim()
  return n.length >= 2 && !/[{}]/.test(n)
}

/** Whether this person may add items (the server checks again). */
export function useCanAddItems(): boolean {
  const { canAny } = usePermissions()
  return canAny('INVENTORY_CREATE', 'INVENTORY_ADMIN')
}

const numberOrNull = (v: string) => v.trim() === '' ? null : Number(v)
const sameName = (a: string, b: string) => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase()

interface Form {
  itemName: string; itemCode: string; hsnSacCode: string; unit: string; gstRate: string
  sellingPrice: string; purchasePrice: string; description: string; keepStock: boolean; openingStock: string
}

function formOf(d: ItemDraft, side: 'sale' | 'purchase'): Form {
  const hsn = String(d.hsnSacCode ?? '').replace(/\D/g, '')
  const price = d.price == null || String(d.price).trim() === '' || !(Number(d.price) >= 0) ? '' : String(Number(d.price))
  return {
    itemName: String(d.name ?? '').trim().slice(0, 200), itemCode: '', hsnSacCode: hsn,
    unit: String(d.unit ?? '').trim().toUpperCase().slice(0, 20) || 'NOS',
    gstRate: d.gstRate == null || String(d.gstRate).trim() === '' ? '18' : String(Number(d.gstRate)),
    sellingPrice: side === 'sale' ? price : '', purchasePrice: side === 'purchase' ? price : '',
    description: String(d.description ?? '').trim().slice(0, 2000),
    // as an item added under Inventory → Items: goods keep stock, services (SAC 99…) don't
    keepStock: !hsn.startsWith('99'), openingStock: '',
  }
}

/**
 * The "Save to my items" link under a line, and its dialog. n: the line's number (for the labels); side: a sale fills the
 * selling price, a purchase the purchase price; onSaved: the item saved (or the one already in the list), to link the line.
 */
export function SaveAsItem({ n, draft, side, onSaved }: {
  n: number
  draft: ItemDraft
  side: 'sale' | 'purchase'
  onSaved: (it: InventoryItem) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <p className="text-xs mt-1">
        <button type="button" className="inline-flex items-center gap-1 underline" style={{ color: 'var(--text-secondary)' }}
          data-testid="line-save-item" aria-label={`Save line ${n}'s item to my items`} onClick={() => setOpen(true)}>
          <PackagePlus size={12} aria-hidden />Save to my items
        </button>
        <span style={{ color: 'var(--text-muted)' }}> — to pick it on any document next time</span>
      </p>
      {open && <SaveItemDialog draft={draft} side={side} onClose={() => setOpen(false)} onSaved={it => { setOpen(false); onSaved(it) }} />}
    </>
  )
}

/** An HSN/SAC code as the server keeps it (ImportValues.hsn): spaces and dots dropped, a lost leading zero put back (0401). */
export function hsnOf(raw: string): string {
  const d = raw.trim().replace(/\.0$/, '').replace(/[\s.]/g, '')
  return /^(\d{3}|\d{5}|\d{7})$/.test(d) ? '0' + d : d
}

/** The dialog: the line's item as an item of the list, every detail editable, saved through the server's item API. */
export function SaveItemDialog({ draft, side, onClose, onSaved }: {
  draft: ItemDraft; side: 'sale' | 'purchase'; onClose: () => void; onSaved: (it: InventoryItem) => void
}) {
  const qc = useQueryClient()
  const [f, setF] = useState<Form>(() => formOf(draft, side))
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF(p => ({ ...p, [k]: v }))
  // an item of this name in the list already: offered instead of a second one
  const name = f.itemName.trim()
  const { data: found } = useQuery({ queryKey: ['item-same-name', name.toLowerCase()], queryFn: () => inventoryApi.items.list({ q: name, size: 10 }),
    enabled: name.length >= 2, staleTime: 5_000 })
  const existing = (found?.content ?? []).find(it => sameName(it.itemName ?? '', name))
  const [touchedStock, setTouchedStock] = useState(false)
  // a SAC code typed in the dialog: a service, no stock (until the person chooses otherwise)
  useEffect(() => { if (!touchedStock) setF(p => ({ ...p, keepStock: !hsnOf(p.hsnSacCode).startsWith('99') })) }, [f.hsnSacCode, touchedStock])
  const hsn = hsnOf(f.hsnSacCode)

  const save = useMutation({
    mutationFn: () => {
      const body: InventoryItemInput = {
        itemName: name, itemCode: f.itemCode.trim() || undefined, hsnSacCode: hsn || undefined, unit: f.unit.trim() || 'NOS',
        gstRate: Number(f.gstRate), sellingPrice: numberOrNull(f.sellingPrice), purchasePrice: numberOrNull(f.purchasePrice),
        description: f.description.trim() || undefined, trackStock: f.keepStock,
        openingStock: f.keepStock ? numberOrNull(f.openingStock) : null,
      }
      return inventoryApi.items.create(body)
    },
    onSuccess: it => {
      for (const key of ['item-search', 'item-same-name', 'inv-items', 'low-stock', 'stock-summary']) qc.invalidateQueries({ queryKey: [key] })
      toast.success(`${it.itemName} is in your items now — pick it on any document`)
      onSaved(it)
    },
    onError: (e: any) => toast.error(apiError(e, 'The item could not be saved')),
  })

  const problem = !name ? 'Enter the item name.'
    : existing ? null
    : hsn && !/^\d{4}(\d{2}){0,2}$/.test(hsn) ? 'HSN/SAC codes have 4, 6 or 8 digits.'
    : [f.sellingPrice, f.purchasePrice, f.openingStock].some(v => v.trim() !== '' && !(Number(v) >= 0)) ? 'Prices and the opening stock must be numbers, not below zero.'
    : f.itemCode.trim() && !/^[A-Za-z0-9][A-Za-z0-9 /_.\-]{0,29}$/.test(f.itemCode.trim()) ? 'Item codes start with a letter or digit, then letters, digits, spaces and - / _ . (30 characters at most).'
    : null
  const unitKnown = UNITS.some(u => u.value === f.unit)
  const belowZero = side === 'sale' && f.keepStock && !(Number(f.openingStock) > 0)

  return (
    <Modal open onClose={onClose} title="Save to my items" subtitle="Saved to Inventory → Items, and offered on every document from now on." size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" className="btn-secondary h-10" onClick={onClose}>Cancel</button>
          {existing
            ? <button type="button" className="btn-primary h-10" data-testid="save-item-use-existing" onClick={() => onSaved(existing)}>Use the item in my list</button>
            : <button type="button" className="btn-primary h-10" data-testid="save-item-save" disabled={!!problem || save.isPending} onClick={() => save.mutate()}>
                {save.isPending ? 'Saving…' : 'Save item'}
              </button>}
        </div>
      }>
      <div className="space-y-4" data-testid="save-item-dialog">
        {existing && (
          <div className="rounded-xl p-3 text-sm" role="status" data-testid="save-item-exists"
            style={{ background: 'rgba(217,119,6,0.08)', border: '1px solid rgba(217,119,6,0.35)' }}>
            <b>{existing.itemName}</b> is in your items already ({existing.itemCode}). Use it on this line, or change the name to save
            a different item.
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2"><label className="label label-required" htmlFor="save-item-name">Item name</label>
            <input id="save-item-name" className="input h-10" value={f.itemName} maxLength={200} autoFocus onChange={e => set('itemName', e.target.value)} /></div>
          <div><label className="label" htmlFor="save-item-code">Item code</label>
            <input id="save-item-code" className="input h-10 font-mono" value={f.itemCode} maxLength={30} placeholder="Left blank: ITM-0001…"
              onChange={e => set('itemCode', e.target.value)} /></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div><label className="label" htmlFor="save-item-hsn">HSN / SAC</label>
            <input id="save-item-hsn" className="input h-10 font-mono" inputMode="numeric" value={f.hsnSacCode} maxLength={8} placeholder="e.g. 8302"
              onChange={e => set('hsnSacCode', e.target.value.replace(/\D/g, ''))} /></div>
          <div><label className="label" htmlFor="save-item-unit">Unit</label>
            <select id="save-item-unit" className="input h-10" value={f.unit} onChange={e => set('unit', e.target.value)}>
              {!unitKnown && <option value={f.unit}>{f.unit}</option>}
              {UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
            </select></div>
          <div><label className="label" htmlFor="save-item-gst">GST rate</label>
            <select id="save-item-gst" className="input h-10" value={f.gstRate} onChange={e => set('gstRate', e.target.value)}>
              {!GST_RATE_OPTIONS.some(o => o.value === f.gstRate) && <option value={f.gstRate}>{f.gstRate}%</option>}
              {GST_RATE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="label" htmlFor="save-item-selling">Selling price (₹, before GST)</label>
            <input id="save-item-selling" className="input h-10" inputMode="decimal" value={f.sellingPrice} placeholder="0.00"
              onChange={e => set('sellingPrice', e.target.value)} /></div>
          <div><label className="label" htmlFor="save-item-purchase">Purchase price (₹, before GST)</label>
            <input id="save-item-purchase" className="input h-10" inputMode="decimal" value={f.purchasePrice} placeholder="0.00"
              onChange={e => set('purchasePrice', e.target.value)} /></div>
        </div>
        <div><label className="label" htmlFor="save-item-about">Description</label>
          <textarea id="save-item-about" className="input min-h-[72px] py-2" rows={3} maxLength={2000} value={f.description}
            placeholder="Brought onto a line with the item — size, model, what the work covers"
            onChange={e => set('description', e.target.value)} /></div>
        <label className="flex items-start gap-2 text-sm cursor-pointer">
          <input type="checkbox" className="mt-0.5" checked={f.keepStock} data-testid="save-item-keep-stock"
            onChange={e => { setTouchedStock(true); set('keepStock', e.target.checked) }} />
          <span>Keep stock for this item
            <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>Invoices take it out of stock and supplier bills bring it in. Leave it off for services and things you don&apos;t count.</span>
          </span>
        </label>
        {f.keepStock && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label" htmlFor="save-item-opening">Opening stock ({f.unit})</label>
              <input id="save-item-opening" className="input h-10" inputMode="decimal" value={f.openingStock} placeholder="Quantity in hand today"
                onChange={e => set('openingStock', e.target.value)} />
              {belowZero && <p className="text-xs mt-1" style={{ color: '#b45309' }} data-testid="save-item-below-zero">
                With none in stock, an invoice for it takes the stock below zero: add what you have, or leave stock off.</p>}</div>
          </div>
        )}
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Batches, expiry, warranty and reorder level: <Link href="/inventory/items" className="underline" target="_blank">Inventory → Items</Link>, once it&apos;s saved.
        </p>
        {problem && <p className="text-sm" role="alert" style={{ color: '#b91c1c' }} data-testid="save-item-problem">{problem}</p>}
      </div>
    </Modal>
  )
}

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
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Lock } from 'lucide-react'
import { ASSET_CATEGORIES, PAID_BY, assetsApi } from '@/lib/api/assets'
import { inr, todayIST } from '@/lib/money'
import { apiError } from '@/lib/utils'
import type { AssetDetail, AssetInput, AssetMethod, AssetPaidBy } from '@/types/assets'

const money = (s: string) => /^\d+(\.\d{1,2})?$/.test(s.trim())
const day = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s)

/** The 31 March that closed the last financial year before today — where depreciation brought in is usually counted to. */
export function lastYearEnd(today = todayIST()): string {
  const [y, m] = today.split('-').map(Number)
  return `${m >= 4 ? y : y - 1}-03-31`
}

interface Fields {
  name: string; category: string; location: string; custodian: string; serial: string; purchaseDate: string; inService: string
  cost: string; salvage: string; method: AssetMethod; life: string; rate: string; paidBy: AssetPaidBy; openingDep: string; openingAsOf: string
  vendor: string; invoice: string; notes: string
}

/** Why the asset can't be saved as it is (as the server checks it); null when it can. */
export function assetProblem(f: Fields, today = todayIST()): string | null {
  if (!f.name.trim()) return 'Name the asset'
  if (!ASSET_CATEGORIES.some(c => c.code === f.category)) return 'Choose what kind of asset it is'
  if (!day(f.purchaseDate)) return 'Enter the day it was bought'
  if (f.purchaseDate > today) return "The day it was bought can't be in the future"
  if (f.inService && day(f.inService) && f.inService < f.purchaseDate) return "It can't be put to use before it was bought"
  if (!money(f.cost) || Number(f.cost) <= 0) return 'Enter what it cost'
  if (f.salvage.trim() && !money(f.salvage)) return 'Enter the salvage value in rupees'
  if (Number(f.salvage || 0) >= Number(f.cost)) return 'The salvage value must be less than the cost'
  if (f.method === 'SLM' && !(/^\d+$/.test(f.life) && Number(f.life) >= 1 && Number(f.life) <= 100)) return 'Enter its useful life: 1 to 100 years'
  if (f.method === 'WDV' && !(money(f.rate) && Number(f.rate) > 0 && Number(f.rate) <= 100)) return 'Enter the depreciation rate: above 0 and up to 100%'
  if (f.paidBy === 'OPENING') {
    if (f.openingDep.trim() && !money(f.openingDep)) return 'Enter the depreciation so far in rupees'
    if (Number(f.openingDep || 0) > Number(f.cost) - Number(f.salvage || 0)) return "The depreciation so far can't be more than the cost less the salvage value"
    if (!day(f.openingAsOf)) return 'Enter the day its depreciation so far is counted to'
    if (f.openingAsOf < f.purchaseDate) return "Its depreciation so far can't be counted to a day before it was bought"
    if (f.openingAsOf > today) return "Its depreciation so far can't be counted to a day in the future"
  }
  return null
}

/**
 * An asset as entered: what it is and where, the day it was bought and put to use, what it cost and how it is depreciated
 * (straight line over its useful life, or at a WDV rate — suggested from its kind), and how it was bought. Once
 * depreciation is posted on it, its cost and depreciation are fixed and only its details change.
 */
export function AssetForm({ asset }: { asset?: AssetDetail }) {
  const router = useRouter()
  const qc = useQueryClient()
  const editing = !!asset
  const fixed = !!asset?.financialsFixed
  const first = ASSET_CATEGORIES.find(c => c.code === 'COMPUTER')!
  const [f, setF] = useState<Fields>(() => asset ? {
    name: asset.name, category: asset.category ?? '', location: asset.location ?? '', custodian: asset.custodian ?? '', serial: asset.serialNumber ?? '',
    purchaseDate: asset.purchaseDate, inService: asset.inServiceDate ?? asset.purchaseDate, cost: String(asset.cost), salvage: String(asset.salvageValue ?? 0),
    method: asset.method, life: String(asset.lifeYears ?? ASSET_CATEGORIES.find(c => c.code === asset.category)?.lifeYears ?? 5),
    rate: String(asset.ratePct ?? ASSET_CATEGORIES.find(c => c.code === asset.category)?.wdvRate ?? 15), paidBy: asset.paidBy,
    openingDep: String(asset.openingDepreciation ?? 0), openingAsOf: asset.openingAsOf ?? '', vendor: asset.vendorName ?? '',
    invoice: asset.invoiceNumber ?? '', notes: asset.notes ?? '',
  } : {
    name: '', category: first.code, location: '', custodian: '', serial: '', purchaseDate: todayIST(), inService: '', cost: '', salvage: '',
    method: 'SLM', life: String(first.lifeYears), rate: String(first.wdvRate), paidBy: 'BANK', openingDep: '', openingAsOf: lastYearEnd(), vendor: '',
    invoice: '', notes: '',
  })
  const [touched, setTouched] = useState({ life: editing, rate: editing })
  const set = (patch: Partial<Fields>) => setF(x => ({ ...x, ...patch }))
  const pickKind = (code: string) => {
    const c = ASSET_CATEGORIES.find(k => k.code === code)
    set({ category: code, ...(c && !touched.life ? { life: String(c.lifeYears) } : {}), ...(c && !touched.rate ? { rate: String(c.wdvRate) } : {}) })
  }
  // with its cost and depreciation fixed, only its details are checked (and sent as they were)
  const problem = !fixed ? assetProblem(f)
    : !f.name.trim() ? 'Name the asset'
    : !ASSET_CATEGORIES.some(c => c.code === f.category) && f.category !== asset?.category ? 'Choose what kind of asset it is' : null
  const cost = money(f.cost) ? Number(f.cost) : 0
  const yearly = f.method === 'SLM'
    ? (/^\d+$/.test(f.life) && Number(f.life) > 0 ? (cost - Number(f.salvage || 0)) / Number(f.life) : 0)
    : (money(f.rate) ? cost * Number(f.rate) / 100 : 0)
  const paid = PAID_BY.find(p => p.value === f.paidBy)!

  const save = useMutation({
    mutationFn: () => {
      const body: AssetInput = {
        name: f.name.trim(), category: f.category, location: f.location.trim() || null, custodian: f.custodian.trim() || null, serialNumber: f.serial.trim() || null,
        purchaseDate: f.purchaseDate, inServiceDate: f.inService || f.purchaseDate, cost: f.cost.trim(), salvageValue: f.salvage.trim() || '0',
        method: f.method, lifeYears: /^\d+$/.test(f.life) ? Number(f.life) : null, ratePct: f.method === 'WDV' ? f.rate.trim() : null, paidBy: f.paidBy,
        openingDepreciation: f.paidBy === 'OPENING' ? (f.openingDep.trim() || '0') : '0', openingAsOf: f.paidBy === 'OPENING' ? f.openingAsOf : null,
        vendorName: f.vendor.trim() || null, invoiceNumber: f.invoice.trim() || null, notes: f.notes.trim() || null,
      }
      return editing ? assetsApi.update(asset!.id, body) : assetsApi.create(body)
    },
    onSuccess: d => {
      qc.invalidateQueries({ queryKey: ['assets'] }); qc.invalidateQueries({ queryKey: ['asset-summary'] })
      qc.setQueryData(['asset', d.id], d)
      toast.success(editing ? 'Asset saved' : `${d.code ?? d.name} added to the register`)
      router.push(`/assets/${d.id}`)
    },
    onError: e => toast.error(apiError(e, 'The asset could not be saved')),
  })

  return (
    <div className="space-y-5" data-testid="asset-form">
      <div className="card grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="md:col-span-2">
          <label className="label label-required" htmlFor="asset-name">What it is</label>
          <input id="asset-name" className="input h-10" value={f.name} maxLength={200} placeholder="Dell Latitude laptop — Asha" onChange={e => set({ name: e.target.value })}
            data-testid="asset-name" />
        </div>
        <div>
          <label className="label label-required" htmlFor="asset-kind">Kind</label>
          <select id="asset-kind" className="input h-10" value={f.category} onChange={e => pickKind(e.target.value)} data-testid="asset-kind">
            {!ASSET_CATEGORIES.some(c => c.code === f.category) && <option value={f.category}>{f.category || 'Choose…'}</option>}
            {ASSET_CATEGORIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="asset-serial">Serial or registration number</label>
          <input id="asset-serial" className="input h-10" value={f.serial} maxLength={100} onChange={e => set({ serial: e.target.value })} data-testid="asset-serial" />
        </div>
        <div>
          <label className="label" htmlFor="asset-where">Where it is</label>
          <input id="asset-where" className="input h-10" value={f.location} maxLength={200} placeholder="Bengaluru office" onChange={e => set({ location: e.target.value })}
            data-testid="asset-location" />
        </div>
        <div>
          <label className="label" htmlFor="asset-who">Who has it</label>
          <input id="asset-who" className="input h-10" value={f.custodian} maxLength={200} placeholder="Asha Rao" onChange={e => set({ custodian: e.target.value })}
            data-testid="asset-custodian" />
        </div>
      </div>

      <fieldset className="card space-y-3" disabled={fixed} aria-labelledby="asset-money-title" data-testid="asset-money">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 id="asset-money-title" className="font-semibold">Cost and depreciation</h2>
          {fixed && <span className="text-xs inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }} data-testid="asset-fixed">
            <Lock size={12} aria-hidden />{asset?.status === 'DISPOSED' ? 'It is gone, so these are fixed' : 'Depreciation is posted on it, so these are fixed — undo the runs to change them'}</span>}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="label label-required" htmlFor="asset-bought">Bought on</label>
            <input id="asset-bought" className="input h-10" type="date" max={todayIST()} value={f.purchaseDate} onChange={e => set({ purchaseDate: e.target.value })}
              data-testid="asset-bought" />
          </div>
          <div>
            <label className="label" htmlFor="asset-used">Put to use on</label>
            <input id="asset-used" className="input h-10" type="date" min={f.purchaseDate} value={f.inService || f.purchaseDate}
              onChange={e => set({ inService: e.target.value })} data-testid="asset-used" />
          </div>
          <div>
            <label className="label label-required" htmlFor="asset-cost">Cost (₹)</label>
            <input id="asset-cost" className="input h-10 text-right" inputMode="decimal" value={f.cost} placeholder="0.00" onChange={e => set({ cost: e.target.value })}
              data-testid="asset-cost" />
          </div>
          <div>
            <label className="label" htmlFor="asset-salvage">Salvage value (₹)</label>
            <input id="asset-salvage" className="input h-10 text-right" inputMode="decimal" value={f.salvage} placeholder="0.00" onChange={e => set({ salvage: e.target.value })}
              data-testid="asset-salvage" />
          </div>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Cost as on the bill with what it took to install it, without the GST you take credit for. Salvage value: what it will fetch when it is finally sold — depreciation stops there.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div className="md:col-span-2">
            <span className="label">Depreciated by</span>
            <div className="flex gap-1 p-1 rounded-xl" role="radiogroup" aria-label="Depreciation method" style={{ border: '1px solid var(--border)' }}>
              {(['SLM', 'WDV'] as AssetMethod[]).map(m => (
                <button key={m} type="button" role="radio" aria-checked={f.method === m} onClick={() => set({ method: m })} className="flex-1 px-3 h-8 rounded-lg text-sm"
                  style={{ background: f.method === m ? 'var(--gold-muted)' : 'transparent', fontWeight: f.method === m ? 600 : 400 }} data-testid={`asset-method-${m.toLowerCase()}`}>
                  {m === 'SLM' ? 'Straight line (equal each year)' : 'Written-down value (a rate a year)'}</button>
              ))}
            </div>
          </div>
          {f.method === 'SLM' ? (
            <div>
              <label className="label label-required" htmlFor="asset-life">Useful life (years)</label>
              <input id="asset-life" className="input h-10 text-right" inputMode="numeric" value={f.life} onChange={e => { setTouched(t => ({ ...t, life: true })); set({ life: e.target.value }) }}
                data-testid="asset-life" />
            </div>
          ) : (
            <div>
              <label className="label label-required" htmlFor="asset-rate">Rate a year (%)</label>
              <input id="asset-rate" className="input h-10 text-right" inputMode="decimal" value={f.rate} onChange={e => { setTouched(t => ({ ...t, rate: true })); set({ rate: e.target.value }) }}
                data-testid="asset-rate" />
            </div>
          )}
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }} data-testid="asset-yearly">
          {f.method === 'SLM' ? 'The useful life suggested is Schedule II of the Companies Act’s for its kind.' : 'The rate suggested is the Income-tax rate for its kind.'}
          {yearly > 0 && <> About <b>{inr(yearly)}</b> {f.method === 'SLM' ? 'a year' : 'in its first full year'}, counted by the day it is in use and posted by your depreciation runs.</>}
        </p>

        <div>
          <span className="label">How it was bought</span>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2" role="radiogroup" aria-label="How it was bought">
            {PAID_BY.map(p => (
              <button key={p.value} type="button" role="radio" aria-checked={f.paidBy === p.value} onClick={() => set({ paidBy: p.value })}
                className="rounded-xl px-3 py-2 text-sm text-left" data-testid={`asset-paid-${p.value.toLowerCase()}`}
                style={{ border: `1px solid ${f.paidBy === p.value ? 'var(--gold)' : 'var(--border)'}`, background: f.paidBy === p.value ? 'var(--gold-muted)' : 'transparent' }}>
                {p.label}</button>
            ))}
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }} data-testid="asset-paid-hint">{paid.hint}</p>
        </div>
        {f.paidBy === 'OPENING' && (
          <div className="grid grid-cols-2 gap-3" data-testid="asset-opening">
            <div>
              <label className="label" htmlFor="asset-od">Depreciation charged so far (₹)</label>
              <input id="asset-od" className="input h-10 text-right" inputMode="decimal" value={f.openingDep} placeholder="0.00" onChange={e => set({ openingDep: e.target.value })}
                data-testid="asset-opening-dep" />
            </div>
            <div>
              <label className="label label-required" htmlFor="asset-asof">Counted up to</label>
              <input id="asset-asof" className="input h-10" type="date" max={todayIST()} value={f.openingAsOf} onChange={e => set({ openingAsOf: e.target.value })}
                data-testid="asset-opening-asof" />
            </div>
            <p className="col-span-2 text-xs" style={{ color: 'var(--text-muted)' }}>From your last balance sheet, usually as on 31 March. Finvosmart depreciates it from the next day.</p>
          </div>
        )}
      </fieldset>

      <div className="card grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="asset-vendor">Bought from</label>
          <input id="asset-vendor" className="input h-10" value={f.vendor} maxLength={200} onChange={e => set({ vendor: e.target.value })} data-testid="asset-vendor" />
        </div>
        <div>
          <label className="label" htmlFor="asset-invoice">Their invoice number</label>
          <input id="asset-invoice" className="input h-10" value={f.invoice} maxLength={50} onChange={e => set({ invoice: e.target.value })} data-testid="asset-invoice" />
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="asset-notes">Notes</label>
          <textarea id="asset-notes" className="input" rows={2} value={f.notes} maxLength={2000} onChange={e => set({ notes: e.target.value })} data-testid="asset-notes" />
        </div>
      </div>

      <div className="sticky bottom-0 z-20 -mx-5 md:-mx-6 -mb-5 md:-mb-6 px-5 md:px-6 py-3 flex items-center justify-between gap-3 flex-wrap"
        style={{ background: 'var(--bg-elevated)', borderTop: '1px solid var(--border)' }}>
        <p className="text-sm" style={{ color: problem ? '#d97706' : 'var(--text-muted)' }} data-testid="asset-status-line">
          {problem ?? `${inr(cost)} · ${f.method === 'SLM' ? `straight line over ${f.life} ${f.life === '1' ? 'year' : 'years'}` : `written-down value at ${f.rate}% a year`}`}</p>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-secondary h-10" onClick={() => router.back()}>Cancel</button>
          <button type="button" className="btn-primary h-10" disabled={!!problem || save.isPending} onClick={() => save.mutate()} data-testid="asset-save">
            {save.isPending ? 'Saving…' : editing ? 'Save' : 'Add to the register'}</button>
        </div>
      </div>
    </div>
  )
}

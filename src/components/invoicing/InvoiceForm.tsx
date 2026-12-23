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

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { AlertTriangle, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import { api } from '@/lib/api/client'
import { crmApi } from '@/lib/api/crm'
import { godownsApi } from '@/lib/api/store'
import { invoicingApi, type InvoiceInput, type InvoiceLineInput } from '@/lib/api/invoicing'
import { ItemPicker, LinkedItem, StockChoice } from '@/components/inventory/ItemPicker'
import { SaveAsItem, savable, useCanAddItems } from '@/components/inventory/SaveAsItem'
import { BatchPicker } from '@/components/inventory/BatchPicker'
import { inventoryApi } from '@/lib/api/inventory'
import { allocateBatches } from '@/lib/inventory'
import { UTGST_STATES, computeInvoice, gstByRate, roundRupee, subMoney } from '@/lib/invoiceMath'
import { checkGstin } from '@/lib/gstin'
import { DOC_LABEL, GST_RATE_OPTIONS, PLACES_OF_SUPPLY, inr, stateName, todayIST } from '@/lib/money'
import { useDebounce } from '@/lib/hooks'
import type { Customer, InventoryItem, Invoice, InvoiceType, Prescription } from '@/types'
import type { WarrantyClaim } from '@/types/warranty'
import { WorkLinkFields, type WorkLink } from '@/components/projects/WorkLinkFields'
import { AddressFields, AddressText } from '@/components/ui/AddressFields'
import { EMPTY_ADDRESS, EMPTY_SHIP_TO, addressBody, addressEmpty, addressProblem, customerBilling, customerShipping, customerShipsToBilling,
  fromText, type AddressParts, type ShipToParts } from '@/lib/address'
import { apiError } from '@/lib/utils'
import { termsDays } from '@/lib/terms'
import { DocumentNumberField } from '@/components/numbering/DocumentNumberField'
import { financialYear, numberProblem, otherYearIn } from '@/lib/numbering'

interface CompanyInfo {
  name?: string; gstin?: string; state?: string; defaultPaymentTerms?: string; invoiceTerms?: string; invoiceNotes?: string
  msmeCategory?: string
}

interface Line extends InvoiceLineInput { key: string }

const TERMS = [
  { value: 'Due on receipt', label: 'Due on receipt' }, { value: 'Net 7', label: '7 days' }, { value: 'Net 15', label: '15 days' },
  { value: 'Net 30', label: '30 days' }, { value: 'Net 45', label: '45 days' }, { value: 'Net 60', label: '60 days' }, { value: 'Net 90', label: '90 days' },
]
const REFS: { key: keyof InvoiceInput; label: string; placeholder: string }[] = [
  { key: 'customerPoNumber', label: 'Customer PO no.', placeholder: 'PO/2026/001' },
  { key: 'workOrderNumber', label: 'Work order no.', placeholder: 'WO-2026-0045' },
  { key: 'contractNumber', label: 'Contract no.', placeholder: 'AMC/2026/07' },
  { key: 'ewayBillNumber', label: 'E-way bill no.', placeholder: '451234567890' },
  { key: 'lrNumber', label: 'LR / consignment no.', placeholder: 'LR-2026-789' },
  { key: 'dcReferenceNumber', label: 'Delivery challan ref.', placeholder: 'DC/26-27/000012' },
  { key: 'rfqNumber', label: 'RFQ / tender ref.', placeholder: 'RFQ-2026-099' },
  { key: 'additionalReference', label: 'Other reference', placeholder: '' },
]

let seq = 0
const newLine = (): Line => ({ key: `l${++seq}`, description: '', hsnSacCode: '', quantity: '1', unit: '', unitPrice: '', discountPct: '', gstRate: '18' })

const addDays = (iso: string, days: number) => {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10)
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000)
const sellerStateCode = (c?: CompanyInfo) => {
  if (c?.gstin && /^\d{2}/.test(c.gstin)) return c.gstin.slice(0, 2)
  const s = (c?.state ?? '').trim().toLowerCase()
  return PLACES_OF_SUPPLY.find(p => p.name.toLowerCase() === s || p.code === s)?.code ?? ''
}
const customerStateCode = (c?: Partial<Customer>, gstin?: string) => {
  if (gstin && checkGstin(gstin).valid) return gstin.slice(0, 2)
  const s = (c?.state ?? '').trim().toLowerCase()
  return PLACES_OF_SUPPLY.find(p => p.name.toLowerCase() === s || p.code === s)?.code ?? ''
}

/** A line a new document starts with (a milestone billed, hours of work, a contract's instalment). */
export interface PresetLine { description: string; quantity: string; unit?: string; unitPrice: string }

export function InvoiceForm({ invoice, defaultType = 'TAX_INVOICE', defaultCustomerId, fromClaim, link, presetLines, presetNotes }: {
  invoice?: Invoice; defaultType?: InvoiceType; defaultCustomerId?: string
  /** a credit note for a customer's warranty claim approved for credit: the goods at what the customer paid, no stock moved */
  fromClaim?: WarrantyClaim | null
  /** a new document for a project (and its milestone) or a contract, and the lines and note it starts with */
  link?: WorkLink | null; presetLines?: PresetLine[] | null; presetNotes?: string | null
}) {
  const router = useRouter()
  const qc = useQueryClient()
  const editing = !!invoice
  // an issued document being changed (22 December 2026): its kind, number and financial year stay; the reason is kept with it
  const issuedEdit = editing && invoice!.status !== 'DRAFT'
  const [editReason, setEditReason] = useState('')
  // a line's item typed but not in the item list: saved to it from the line (who may add items)
  const canAddItems = useCanAddItems()

  const { data: company } = useQuery<CompanyInfo>({ queryKey: ['company'], queryFn: () => api.get('/admin/company').then(r => r.data.data) })

  const [type, setType] = useState<InvoiceType>(invoice?.invoiceType ?? defaultType)
  const [date, setDate] = useState(invoice?.invoiceDate ?? todayIST())
  // the document's number: empty on a new one — the series' next (Settings → Document numbering) — or one typed for it
  const [number, setNumber] = useState(invoice?.invoiceNumber ?? '')
  // the numbering series a new document is numbered from when no number is typed (null: the kind's default)
  const [seriesId, setSeriesId] = useState<string | null>(null)
  const [terms, setTerms] = useState(invoice?.paymentTerms ?? '')
  const [due, setDue] = useState(invoice?.dueDate ?? '')
  const [dueTouched, setDueTouched] = useState(!!invoice?.dueDate)
  const [customer, setCustomer] = useState<Partial<Customer> | null>(invoice ? { id: invoice.customerId, name: invoice.customerName, gstin: invoice.customerGstin } : null)
  const [gstin, setGstin] = useState(invoice?.customerGstin ?? '')
  // Bill to and Ship to, in parts. "Same as billing address" ships to the billing address itself — the form shows it
  // and the server prints it under Ship to; untick it to enter where the goods go.
  const [billTo, setBillTo] = useState<AddressParts>(() => invoice?.billing ? { ...EMPTY_ADDRESS, ...invoice.billing } : fromText(invoice?.billingAddress))
  const [shipSame, setShipSame] = useState(() => invoice ? invoice.shipSameAsBilling ?? !(invoice.shippingAddress && invoice.shippingAddress !== invoice.billingAddress) : true)
  const [shipTo, setShipTo] = useState<ShipToParts>(() => invoice?.shipping ? { ...EMPTY_SHIP_TO, ...invoice.shipping }
    : { ...EMPTY_SHIP_TO, ...fromText(invoice?.shipSameAsBilling ? null : invoice?.shippingAddress) })
  /** the customer's addresses, as the customer is set up */
  const takeAddresses = (c?: Partial<Customer> | null) => {
    setBillTo(customerBilling(c)); setShipSame(customerShipsToBilling(c)); setShipTo(customerShipping(c))
  }
  const [pos, setPos] = useState(invoice?.placeOfSupply ?? '')
  const [reverseCharge, setReverseCharge] = useState(!!invoice?.reverseCharge)
  const [lines, setLines] = useState<Line[]>(() => invoice?.lineItems?.length
    ? invoice.lineItems.map(l => ({ key: `l${++seq}`, itemId: l.itemId ?? undefined, description: l.description, longDescription: l.longDescription || undefined, hsnSacCode: l.hsnSacCode ?? '',
        quantity: String(l.quantity), unit: l.unit ?? '', unitPrice: String(l.unitPrice), discountPct: l.discountPct ? String(l.discountPct) : '',
        gstRate: String(l.gstRate ?? 0), batchId: l.batchId ?? undefined }))
    : presetLines?.length ? presetLines.map(l => ({ ...newLine(), description: l.description, quantity: l.quantity, unit: l.unit ?? '', unitPrice: l.unitPrice }))
    : [newLine()])
  // the project (and milestone) and contract it is for: kept as they are on a draft being edited, even where they can't be shown
  const [work, setWork] = useState<WorkLink>(() => ({
    projectId: invoice?.projectId ?? link?.projectId ?? null, milestoneId: invoice?.projectMilestoneId ?? link?.milestoneId ?? null,
    contractId: invoice?.contractId ?? link?.contractId ?? null,
  }))
  const [discount, setDiscount] = useState(invoice?.discountAmount && Number(invoice.discountAmount) > 0 && !invoice.lineItems?.some(l => Number(l.discountPct) > 0) ? String(invoice.discountAmount) : '')
  const [roundOff, setRoundOff] = useState(true)
  const [notes, setNotes] = useState(invoice?.notes ?? presetNotes ?? '')
  const [termsText, setTermsText] = useState(invoice?.terms ?? '')
  const [refs, setRefs] = useState<Record<string, string>>(() => Object.fromEntries(REFS.map(r => [r.key, (invoice as any)?.[r.key] ?? ''])))
  const [showRefs, setShowRefs] = useState(REFS.some(r => (invoice as any)?.[r.key]))
  // Tax invoices and credit notes move the stock of linked items when issued (the user can say no).
  const [updateStock, setUpdateStock] = useState(invoice ? invoice.movesStock !== false : true)
  // with more than one godown: the one the goods leave from (or come back into) — the main one unless chosen
  const [godownId, setGodownId] = useState<string>(invoice?.godownId ?? '')
  const { data: godowns = [] } = useQuery({ queryKey: ['godowns'], queryFn: godownsApi.list, staleTime: 60_000, retry: false })
  const godownChoices = godowns.filter(g => g.active || g.id === godownId)
  // a sale of Schedule H, H1 or X medicines: the patient and the prescriber (the Schedule H1 register)
  const [rx, setRx] = useState<Prescription>(() => invoice?.prescription ?? {})
  const defaultsApplied = useRef(editing)
  // a credit note for a warranty claim: it resolves the claim when issued, and moves no stock
  const claim = fromClaim && !editing ? fromClaim : null
  // …and a draft of one being edited: still linked to its claim (the server keeps the link and moves no stock)
  const linkedClaim = claim ? { id: claim.id, number: claim.number } : invoice?.warrantyClaimId ? { id: invoice.warrantyClaimId, number: invoice.warrantyClaimNumber } : null
  const claimApplied = useRef(false)
  useEffect(() => {
    if (!claim || claimApplied.current) return
    claimApplied.current = true
    setType('CREDIT_NOTE')
    setUpdateStock(false)
    setLines([{ ...newLine(), itemId: claim.itemId ?? undefined, description: claim.description, hsnSacCode: claim.hsn ?? '',
      quantity: String(Number(claim.quantity)), unit: claim.unit ?? '', unitPrice: claim.unitRate != null ? String(Number(claim.unitRate)) : '',
      gstRate: String(Number(claim.gstRate ?? 0)) }])
    setNotes(`Credit for warranty claim ${claim.number}${claim.invoiceNumber ? ` against invoice ${claim.invoiceNumber}` : ''}${claim.serialNo ? ` (serial ${claim.serialNo})` : ''}`)
  }, [claim])

  // A new document for a given customer (e.g. "New quotation" from a lead that became a customer).
  const { data: presetCustomer } = useQuery({ queryKey: ['customer', defaultCustomerId], queryFn: () => crmApi.customers.get(defaultCustomerId!), enabled: !!defaultCustomerId && !editing })
  const presetApplied = useRef(false)
  useEffect(() => {
    if (!presetCustomer || presetApplied.current || customer?.id) return
    presetApplied.current = true
    setCustomer(presetCustomer)
    setGstin(presetCustomer.gstin ?? '')
    takeAddresses(presetCustomer)
    if (presetCustomer.paymentTerms) { setTerms(presetCustomer.paymentTerms); setDueTouched(false) }
  }, [presetCustomer]) // eslint-disable-line react-hooks/exhaustive-deps

  // company defaults for a new invoice: terms, notes, terms & conditions
  useEffect(() => {
    if (!company || defaultsApplied.current) return
    defaultsApplied.current = true
    if (!terms) setTerms(company.defaultPaymentTerms || 'Net 30')
    if (!notes && !claim && company.invoiceNotes) setNotes(company.invoiceNotes)
    if (!termsText && company.invoiceTerms) setTermsText(company.invoiceTerms)
  }, [company]) // eslint-disable-line react-hooks/exhaustive-deps

  // due date follows the terms until the user picks one
  useEffect(() => {
    if (dueTouched) return
    const d = termsDays(terms)
    setDue(d === null || !date ? '' : addDays(date, d))
  }, [terms, date, dueTouched])

  const seller = sellerStateCode(company)
  const placeCode = pos || customerStateCode(customer ? { ...customer, state: billTo.state || customer.state } : undefined, gstin) || seller
  const interState = !!seller && !!placeCode && seller !== placeCode
  const utgst = UTGST_STATES.includes(seller)

  const totals = useMemo(() => {
    try {
      const filled = lines.filter(l => String(l.description).trim() || l.unitPrice !== '')
      if (filled.length === 0) return { error: null as string | null, value: null }
      return { error: null, value: computeInvoice(filled.map(l => ({ quantity: l.quantity, rate: l.unitPrice === '' ? '0' : l.unitPrice, discountPct: l.discountPct || null, gstRate: l.gstRate })), interState, discount || null, roundOff) }
    } catch (e: any) {
      return { error: e.message as string, value: null }
    }
  }, [lines, interState, discount, roundOff])

  // Reverse charge: the GST is shown but the customer pays it to the government, so the total is the value only.
  const charged = useMemo(() => {
    if (!totals.value) return null
    if (!reverseCharge) return { total: totals.value.total, roundOff: totals.value.roundOff }
    const total = roundOff ? roundRupee(totals.value.taxable) : totals.value.taxable
    return { total, roundOff: subMoney(total, totals.value.taxable) }
  }, [totals.value, reverseCharge, roundOff])

  // the GST by rate, as the PDF prints it under the taxable value
  const gstRows = useMemo(() => totals.value ? gstByRate(totals.value.lines, totals.value, interState, utgst ? 'UTGST' : 'SGST', inr) : [],
    [totals.value, interState, utgst])
  // the second date: the day a quotation's or proforma's offer holds until, the day an invoice is due; a challan has none
  const validity = type === 'QUOTATION' || type === 'PROFORMA'
  const dated = type !== 'DELIVERY_CHALLAN'
  const docWord = type === 'TAX_INVOICE' ? 'invoice' : DOC_LABEL[type].toLowerCase()

  const taxCharged = totals.value && Number(totals.value.tax) > 0
  const unregistered = company && !company.gstin
  const msmeDays = due && date ? daysBetween(date, due) : 0
  const msmeWarning = (type === 'TAX_INVOICE' || type === 'DEBIT_NOTE') && company && ['MICRO', 'SMALL'].includes((company.msmeCategory ?? '').toUpperCase()) && msmeDays > 45
  const gstinCheck = gstin ? checkGstin(gstin) : null
  /** a registered customer's state is the one their GSTIN gives */
  const gstinState = gstinCheck?.valid ? gstinCheck.stateName ?? null : null

  const setLine = (key: string, patch: Partial<Line>) => setLines(ls => ls.map(l => (l.key === key ? { ...l, ...patch } : l)))
  /** An item from the list on a line (picked, or just saved from it): its name, HSN/SAC, unit, rate and GST, and its description unless the line has one. */
  const pickItem = (l: Line, it: InventoryItem, saved = false) => setLine(l.key, { itemId: it.id, description: it.itemName, hsnSacCode: it.hsnSacCode ?? '', unit: it.unit ?? '',
    // an item saved from this line without a price keeps the line's rate
    unitPrice: it.sellingPrice != null ? String(it.sellingPrice) : saved ? String(l.unitPrice ?? '') : '', gstRate: String(it.gstRate ?? 18), batchId: undefined,
    ...(!l.longDescription?.trim() && it.description?.trim() ? { longDescription: it.description.trim() } : {}) })
  /** One line spread over batches: a copy of it per batch, each with its quantity. */
  const splitLine = (key: string, parts: { batchId: string; quantity: number }[]) => setLines(ls => ls.flatMap(l => l.key !== key ? [l]
    : parts.map((p, n) => ({ ...l, key: n === 0 ? l.key : `l${++seq}`, batchId: p.batchId, quantity: String(p.quantity) }))))
  const movesStockType = type === 'TAX_INVOICE' || type === 'CREDIT_NOTE'
  const linkedLines = lines.filter(l => l.itemId && String(l.description).trim()).length

  // the items on the lines, and the batches of those kept by batch (the same queries the line pickers use)
  const linkedIds = Array.from(new Set(lines.map(l => l.itemId).filter((x): x is string => !!x)))
  const itemQs = useQueries({ queries: linkedIds.map(id => ({ queryKey: ['item', id], queryFn: () => inventoryApi.items.get(id), staleTime: 30_000, retry: false })) })
  const batchIds = linkedIds.filter((_, i) => !!itemQs[i]?.data?.trackBatchNumbers)
  const batchQs = useQueries({ queries: batchIds.map(id => ({ queryKey: ['item-batches', id], queryFn: () => inventoryApi.items.batches(id), staleTime: 15_000 })) })
  const batchesByItem: Record<string, { id: string; batchNo: string; expiryDate?: string | null; quantity: number }[]> = {}
  batchIds.forEach((id, i) => { if (batchQs[i]?.data) batchesByItem[id] = batchQs[i].data! })
  // which batch each sales line takes, the lines above first (as the server works it out)
  const alloc = type === 'TAX_INVOICE' ? allocateBatches(lines.filter(l => String(l.description).trim()), batchesByItem, date) : {}

  // medicines on prescription: the schedule of each linked item, and whether the buyer holds a drug licence
  const saleIds = type === 'TAX_INVOICE' ? linkedIds : []
  const { data: sched } = useQuery({
    queryKey: ['schedule-check', customer?.id ?? '', [...saleIds].sort().join(',')],
    queryFn: () => invoicingApi.scheduleCheck(customer?.id, saleIds), enabled: saleIds.length > 0, staleTime: 30_000, retry: false,
  })
  const scheduled = type === 'TAX_INVOICE' ? lines.filter(l => l.itemId && String(l.description).trim() && sched?.schedules?.[l.itemId]) : []
  const codes = new Set(scheduled.map(l => sched!.schedules[l.itemId!]))
  const registered = scheduled.filter(l => ['H1', 'X'].includes(sched!.schedules[l.itemId!]))
  const forRegister = registered.length > 0 && !sched?.licensedBuyer
  const rxMissing = !forRegister ? [] : [!rx.patientName?.trim() && "the patient's name", !rx.prescriberName?.trim() && "the prescriber's name",
    !rx.prescriberAddress?.trim() && "the prescriber's address"].filter((x): x is string => !!x)
  const rxGiven = Object.values(rx).some(v => typeof v === 'string' && v.trim() !== '')
  const setRxField = (k: keyof Prescription, v: string) => setRx(p => ({ ...p, [k]: v }))

  // the number a new document gets (nothing is used up until it is saved); a typed one is checked as the server checks it
  const fy = date ? financialYear(date) : ''
  const typedNumber = number.trim()
  const numberChanged = editing ? !!typedNumber && typedNumber !== invoice!.invoiceNumber : !!typedNumber
  const numberBad = numberChanged ? numberProblem(typedNumber) : null
  const numberYear = typedNumber && fy ? otherYearIn(typedNumber, fy) : null
  const movedYear = editing && !!invoice?.financialYear && !!fy && fy !== invoice.financialYear && !numberChanged

  const save = useMutation({
    mutationFn: async (then: 'view' | 'send') => {
      const body: InvoiceInput = {
        invoiceType: type, invoiceDate: date, dueDate: dated ? due || null : null, customerId: customer!.id!,
        ...(numberChanged ? { invoiceNumber: typedNumber } : {}),
        ...(!editing && !typedNumber && seriesId ? { seriesId } : {}),
        customerName: customer!.name, customerGstin: gstin || undefined,
        // the addresses in parts; ticked "same as billing": the goods go to the billing address (no address of their own)
        billing: addressBody({ ...billTo, state: gstinState ?? billTo.state }), shipSameAsBilling: shipSame,
        shipping: shipSame ? null : addressBody(shipTo),
        placeOfSupply: pos || undefined, reverseCharge,
        lineItems: lines.filter(l => String(l.description).trim()).map(l => ({
          itemId: l.itemId, description: String(l.description).trim(), hsnSacCode: l.hsnSacCode || undefined, quantity: l.quantity,
          longDescription: l.longDescription?.trim() ? l.longDescription.replace(/\s+$/, '') : null,
          unit: l.unit || undefined, unitPrice: l.unitPrice === '' ? 0 : l.unitPrice, discountPct: l.discountPct || 0, gstRate: l.gstRate,
          ...(movesStockType && l.itemId && l.batchId ? { batchId: l.batchId } : {}),
        })),
        paymentTerms: dated ? terms || undefined : undefined, notes, terms: termsText, discountAmount: discount || null, roundOff,
        ...Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, v.trim() || undefined])),
        ...(movesStockType && !linkedClaim ? { updateStock, godownId: godownId || null } : {}),
        // a credit note for a warranty claim: linked to it (when made), moving no stock
        ...(linkedClaim ? { updateStock: false, godownId: null, ...(claim ? { warrantyClaimId: claim.id } : {}) } : {}),
        projectId: work.projectId, projectMilestoneId: work.projectId ? work.milestoneId : null, contractId: work.contractId,
        // kept while the bill has scheduled medicines (or while that can't be checked)
        prescription: type === 'TAX_INVOICE' && rxGiven && (codes.size > 0 || !sched) ? {
          patientName: rx.patientName?.trim() || null, prescriberName: rx.prescriberName?.trim() || null,
          prescriberAddress: rx.prescriberAddress?.trim() || null, prescriberRegNo: rx.prescriberRegNo?.trim() || null,
          reference: rx.reference?.trim() || null, date: rx.date || null,
        } : null,
      }
      const saved = editing
        ? await invoicingApi.update(invoice!.id, issuedEdit ? { ...body, editReason: editReason.trim() || undefined } : body)
        : await invoicingApi.create(body)
      return { saved, then }
    },
    onSuccess: ({ saved, then }) => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['inv-stats'] })
      qc.setQueryData(['invoice', saved.id], saved)
      qc.invalidateQueries({ queryKey: ['invoice', saved.id] })
      toast.success(issuedEdit ? `Changes to ${saved.invoiceNumber} saved` : editing ? 'Draft updated' : `Draft ${saved.invoiceNumber} saved`)
      // what followed from changing an issued document: the books, stock, its status, the copy the customer has…
      if (issuedEdit && saved.editNotes?.length) toast(saved.editNotes.join('\n'), { duration: 9000, icon: 'ℹ️' })
      router.push(`/invoicing/${saved.id}${then === 'send' ? '?send=1' : ''}`)
    },
    onError: (e: any) => toast.error(apiError(e, 'The invoice could not be saved')),
  })

  const problems: string[] = []
  if (!customer?.id) problems.push('Choose a customer')
  if (!lines.some(l => String(l.description).trim())) problems.push('Add at least one line')
  if (lines.some(l => String(l.description).trim() && (l.unitPrice === '' || Number(l.quantity) <= 0))) problems.push('Every line needs a quantity and a rate')
  if (totals.error) problems.push(totals.error)
  if (gstinCheck && !gstinCheck.valid) problems.push("The customer's GSTIN isn't valid")
  { const bad = addressProblem(billTo, 'billing') ?? (shipSame ? null : addressProblem(shipTo, 'shipping')); if (bad) problems.push(bad) }
  if (customer?.id && !shipSame && addressEmpty(shipTo)) problems.push('Enter the shipping address, or tick “Same as billing address”')
  if (!shipSame && shipTo.gstin?.trim() && !checkGstin(shipTo.gstin).valid) problems.push("The receiver's GSTIN isn't valid")
  if (dated && due && date && due < date) problems.push(validity ? "“Valid until” can't be before the date" : "The due date can't be before the invoice date")
  if (issuedEdit && invoice!.financialYear && fy && fy !== invoice!.financialYear)
    problems.push(`An issued document stays in financial year ${invoice!.financialYear} — date it within that year`)
  // an expired batch can't be billed (the server refuses it too)
  lines.forEach((l, i) => {
    if (type !== 'TAX_INVOICE' || !l.itemId || !l.batchId || !String(l.description).trim()) return
    const b = batchesByItem[l.itemId]?.find(x => x.id === l.batchId)
    if (b?.expiryDate && b.expiryDate < date) problems.push(`Line ${i + 1}: batch ${b.batchNo} has expired — choose another batch`)
  })
  if (rx.date && date && rx.date > date) problems.push("The prescription can't be dated after the bill")
  if (numberBad) problems.push(`Number: ${numberBad}`)
  // sending issues the bill: Schedule H1 and X medicines go in the register with the patient and prescriber
  const sendProblem = rxMissing.length ? `To send it, enter ${rxMissing.length === 3 ? "the patient's name and the prescriber's name and address"
    : rxMissing.join(' and ')} (Schedule H1 register)` : null

  return (
    <div className="space-y-5">
      {/* ── Who and when ─────────────────────────────────────────────── */}
      <div className="card space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="label">Document</label>
            <select className="input h-10" value={type} onChange={e => setType(e.target.value as InvoiceType)} disabled={editing}>
              {Object.entries(DOC_LABEL).filter(([k]) => k !== 'OPENING_BALANCE').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {issuedEdit ? (
            <div>
              <label className="label" htmlFor="inv-number">Number</label>
              <input id="inv-number" className="input h-10 font-mono" value={invoice!.invoiceNumber} readOnly disabled aria-describedby="inv-number-hint" />
              <p id="inv-number-hint" className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>To change it, use “Change number” on the document.</p>
            </div>
          ) : editing ? (
            <div>
              <label className="label" htmlFor="inv-number">Number</label>
              <input id="inv-number" className="input h-10 font-mono" maxLength={30} value={number} placeholder={invoice!.invoiceNumber}
                onChange={e => setNumber(e.target.value.replace(/\s/g, ''))} aria-describedby="inv-number-hint" />
              <p id="inv-number-hint" className="text-[11px] mt-1" style={{ color: numberBad ? '#b45309' : 'var(--text-muted)' }}>
                {numberBad ?? (movedYear ? 'Moved to another financial year: it gets that year\'s next number.' : 'Change it to correct the number.')}
              </p>
            </div>
          ) : (
            <DocumentNumberField id="inv-number" type={type} date={date} value={{ seriesId, number }}
              onChange={v => { setSeriesId(v.seriesId); setNumber(v.number) }} />
          )}
          <div>
            <label className="label label-required">Date</label>
            <input className="input h-10" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          {dated && <>
            <div>
              <label className="label">Payment terms</label>
              <select className="input h-10" value={TERMS.some(t => t.value === terms) ? terms : terms ? '__custom' : ''} onChange={e => { setTerms(e.target.value === '__custom' ? terms : e.target.value); setDueTouched(false) }}>
                <option value="">—</option>
                {TERMS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                {terms && !TERMS.some(t => t.value === terms) && <option value="__custom">{terms}</option>}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="inv-due">{validity ? 'Valid until' : 'Due date'}</label>
              <input id="inv-due" className="input h-10" type="date" value={due} min={date} onChange={e => { setDue(e.target.value); setDueTouched(true) }} />
            </div>
          </>}
        </div>
        {numberYear && !numberBad && (
          <Notice tone="amber">The number names the year {numberYear}, but the date is in {fy}. Check the number — GST numbers run per financial year.</Notice>
        )}
        {msmeWarning && (
          <Notice tone="amber">As a {company!.msmeCategory!.toLowerCase()} enterprise you are entitled to be paid within 45 days (MSMED Act, Section 15). These terms allow {msmeDays} days.</Notice>
        )}

        <CustomerPicker value={customer} onChange={c => {
          setCustomer(c)
          setGstin(c?.gstin ?? '')
          takeAddresses(c)
          if (c?.paymentTerms && !editing) { setTerms(c.paymentTerms); setDueTouched(false) }
          setPos('')
        }} />

        {customer && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="label">Customer GSTIN</label>
              <input className="input h-10 font-mono uppercase" value={gstin} maxLength={15} placeholder="Unregistered customer"
                onChange={e => setGstin(e.target.value.toUpperCase().replace(/\s/g, ''))} />
              {gstinCheck && !gstinCheck.valid && <p className="text-xs mt-1" style={{ color: '#dc2626' }}>{gstinCheck.problems?.[0] ?? 'Not a valid GSTIN'}</p>}
            </div>
            <div>
              <label className="label">Place of supply</label>
              <select className="input h-10" value={pos} onChange={e => setPos(e.target.value)}>
                <option value="">{placeCode ? `${stateName(placeCode)} (${placeCode}) — from ${gstin ? 'GSTIN' : 'customer'}` : 'Choose the state'}</option>
                {PLACES_OF_SUPPLY.map(p => <option key={p.code} value={p.code}>{p.name} ({p.code})</option>)}
              </select>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {!seller ? 'Add your GSTIN or state in Settings → Company to work out the tax type.'
                  : interState ? 'Inter-state supply: IGST' : `Within the state: CGST + ${utgst ? 'UTGST' : 'SGST'}`}
              </p>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={reverseCharge} onChange={e => setReverseCharge(e.target.checked)} />
                Tax payable on reverse charge
              </label>
            </div>
            <fieldset className="md:col-span-3 space-y-2" data-testid="bill-to">
              <legend className="text-sm font-semibold mb-1">Billing address</legend>
              <AddressFields idPrefix="bill" which="billing" value={billTo} onChange={v => setBillTo(v)} stateFromGstin={gstinState} />
            </fieldset>
            <fieldset className="md:col-span-3 space-y-2" data-testid="ship-to">
              <legend className="text-sm font-semibold mb-1">Shipping address</legend>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" id="ship-same" checked={shipSame}
                  onChange={e => {
                    const same = e.target.checked
                    setShipSame(same)
                    // unticked with nothing entered yet: start from the billing address, to change only what differs
                    if (!same && addressEmpty(shipTo)) setShipTo(t => ({ ...t, ...billTo, state: gstinState ?? billTo.state }))
                  }} />
                Same as billing address
              </label>
              {shipSame ? (
                <div className="rounded-lg px-3 py-2" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
                  <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>The goods go to the billing address:</p>
                  <AddressText value={{ name: customer.name, ...billTo, state: gstinState ?? billTo.state, gstin }} empty="Enter the billing address above" testId="ship-summary" />
                </div>
              ) : (
                <AddressFields idPrefix="ship" which="shipping" withName withGstin value={shipTo} onChange={v => setShipTo(v)} />
              )}
            </fieldset>
          </div>
        )}
      </div>

      <WorkLinkFields side="invoice" partyId={customer?.id} value={work} onChange={setWork} />

      {/* ── Lines ─────────────────────────────────────────────────────── */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold">Items and services</h3>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Rates exclude GST</span>
        </div>
        <div className="space-y-3">
          {lines.map((l, i) => {
            const r = totals.value?.lines[lines.filter(x => String(x.description).trim() || x.unitPrice !== '').indexOf(l)]
            return (
              // one row on wide screens, each column as wide as it needs (an amount like ₹1,05,02,000.00 never runs into the
              // GST column); stacked on narrower ones, every line with its labels
              <div key={l.key} data-testid="invoice-line" className="grid grid-cols-12 gap-2 items-start pb-3 xl:grid-cols-[minmax(12rem,1fr)_6.5rem_6rem_5rem_7.5rem_5rem_6rem_minmax(9rem,auto)_2.5rem]" style={{ borderBottom: '1px solid var(--border)' }}>
                <div className="col-span-12 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Item name</label>
                  <ItemPicker value={String(l.description)} price="selling" placeholder="Item or service" label={`Line ${i + 1} item name`}
                    onChange={v => setLine(l.key, { description: v })} onPick={it => pickItem(l, it)} />
                  {l.itemId && <LinkedItem itemId={l.itemId} quantity={l.quantity} selling={type === 'TAX_INVOICE' && updateStock}
                    onUnlink={() => setLine(l.key, { itemId: undefined, batchId: undefined })} />}
                  {!l.itemId && canAddItems && savable(String(l.description)) && (
                    <SaveAsItem n={i + 1} side="sale" onSaved={it => pickItem(l, it, true)}
                      draft={{ name: String(l.description), description: l.longDescription, hsnSacCode: l.hsnSacCode, unit: l.unit, gstRate: l.gstRate, price: l.unitPrice }} />
                  )}
                  {l.itemId && movesStockType && (
                    <BatchPicker itemId={l.itemId} value={l.batchId} kind={type === 'CREDIT_NOTE' ? 'return' : 'sale'} quantity={l.quantity} date={date}
                      taken={alloc[l.key]?.takenBefore} price={{ rate: l.unitPrice, discountPct: l.discountPct, gstRate: l.gstRate }}
                      onRate={rate => setLine(l.key, { unitPrice: rate })}
                      onChange={b => setLine(l.key, { batchId: b })} onSplit={parts => splitLine(l.key, parts)} />
                  )}
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>HSN/SAC</label>
                  <input className="input h-10 font-mono" value={l.hsnSacCode ?? ''} maxLength={8} inputMode="numeric"
                    onChange={e => setLine(l.key, { hsnSacCode: e.target.value.replace(/\D/g, '') })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Qty</label>
                  <input className="input h-10 text-right" value={l.quantity} inputMode="decimal" onChange={e => setLine(l.key, { quantity: e.target.value })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Unit</label>
                  <input className="input h-10" value={l.unit ?? ''} placeholder="nos" maxLength={20} onChange={e => setLine(l.key, { unit: e.target.value })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Rate (₹)</label>
                  <input className="input h-10 text-right" value={l.unitPrice} inputMode="decimal" placeholder="0.00" onChange={e => setLine(l.key, { unitPrice: e.target.value })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Disc %</label>
                  <input className="input h-10 text-right" value={l.discountPct ?? ''} inputMode="decimal" placeholder="0" onChange={e => setLine(l.key, { discountPct: e.target.value })} />
                </div>
                <div className="col-span-6 sm:col-span-3 xl:col-span-1 min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>GST</label>
                  <select className="input h-10" value={String(l.gstRate)} onChange={e => setLine(l.key, { gstRate: e.target.value })}>
                    {GST_RATE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.value}%</option>)}
                    {!GST_RATE_OPTIONS.some(o => o.value === String(l.gstRate)) && <option value={String(l.gstRate)}>{String(l.gstRate)}%</option>}
                  </select>
                </div>
                <div className="col-span-9 sm:col-span-4 xl:col-span-1 text-right min-w-0">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'}>Amount</label>
                  <p className="font-mono text-sm h-10 flex items-center justify-end whitespace-nowrap tabular-nums" data-testid="line-amount">{r ? inr(r.total) : '—'}</p>
                </div>
                <div className="col-span-3 sm:col-span-2 xl:col-span-1 flex flex-col items-end">
                  <label className={i === 0 ? 'label' : 'label xl:hidden'} aria-hidden>&nbsp;</label>
                  <button type="button" className="btn-icon w-9 h-10" aria-label="Remove line" disabled={lines.length === 1}
                    onClick={() => setLines(ls => ls.filter(x => x.key !== l.key))}><Trash2 size={14} /></button>
                </div>
                {/* the description apart from the name: the whole width of the line, under it */}
                <div className="col-span-12 xl:col-span-full -mt-1 min-w-0">
                  <LineDescription id={`about-${l.key}`} n={i + 1} value={l.longDescription} onChange={v => setLine(l.key, { longDescription: v })} />
                </div>
              </div>
            )
          })}
        </div>
        <button type="button" className="btn-secondary h-9 mt-3" onClick={() => setLines(ls => [...ls, newLine()])}><Plus size={14} />Add line</button>
        {linkedClaim ? (
          <p className="text-xs mt-3 rounded-xl px-3 py-2" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', color: 'var(--text-muted)' }} data-testid="invoice-claim-link">
            For warranty claim <Link href={`/warranty/${linkedClaim.id}`} className="underline font-mono">{linkedClaim.number}</Link>: issuing it resolves the claim. Nothing comes back into stock — the faulty goods aren’t stock to sell.
          </p>
        ) : movesStockType && linkedLines > 0 && (
          <StockChoice direction={type === 'CREDIT_NOTE' ? 'salesReturn' : 'sale'} checked={updateStock} onChange={setUpdateStock} linked={linkedLines} />
        )}
        {!linkedClaim && movesStockType && linkedLines > 0 && updateStock && godownChoices.length > 1 && (
          <div className="mt-3 max-w-sm"><label className="label" htmlFor="inv-godown">{type === 'CREDIT_NOTE' ? 'Goods come back into' : 'Goods leave from'}</label>
            <select id="inv-godown" className="input h-10" value={godownId || (godowns.find(g => g.main)?.id ?? '')} onChange={e => setGodownId(godowns.find(g => g.id === e.target.value)?.main ? '' : e.target.value)} data-testid="invoice-godown">
              {godownChoices.map(g => <option key={g.id} value={g.id}>{g.name}{g.main ? ' (main)' : ''}</option>)}
            </select></div>
        )}
        {codes.size > 0 && (
          <PrescriptionBox rx={rx} set={setRxField} customerName={customer?.name} forRegister={forRegister} missing={rxMissing}
            licence={sched?.licensedBuyer ? sched.buyerLicence ?? '' : null}
            medicines={(forRegister ? registered : scheduled).map(l => `${String(l.description).trim()} (Sch. ${sched!.schedules[l.itemId!]})`)} />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <div className="space-y-3">
            <div>
              <label className="label">Notes (printed on the {docWord})</label>
              <textarea className="input" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Thank you for your business." />
            </div>
            <div>
              <label className="label">Terms and conditions</label>
              <textarea className="input" rows={3} value={termsText} onChange={e => setTermsText(e.target.value)} placeholder="Interest at 18% p.a. on payments after the due date." />
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm" style={{ color: 'var(--text-secondary)' }} htmlFor="inv-discount">Discount on the whole invoice (₹)</label>
              <input id="inv-discount" className="input h-9 w-36 text-right" value={discount} inputMode="decimal" placeholder="0.00" onChange={e => setDiscount(e.target.value)} />
            </div>
            {totals.value && (
              <>
                {Number(totals.value.discount) > 0 && <Row label="Value before discount" value={inr(totals.value.subtotal)} />}
                {Number(totals.value.discount) > 0 && <Row label="Discount" value={'−' + inr(totals.value.discount)} />}
                <Row label="Taxable value" value={inr(totals.value.taxable)} />
                {reverseCharge && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Reverse charge: your customer pays this GST to the government — it's shown on the invoice but not added to the total.</p>}
                <div data-testid="form-gst-rows" className="space-y-2">
                  {gstRows.map(r => <Row key={r.label} label={r.label} value={inr(r.amount)} strong={r.total} />)}
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                    <input type="checkbox" checked={roundOff} onChange={e => setRoundOff(e.target.checked)} /> Round off to the rupee
                  </label>
                  <span className="font-mono">{Number(charged?.roundOff) === 0 ? '0.00' : (Number(charged?.roundOff) > 0 ? '+' : '') + charged?.roundOff}</span>
                </div>
                <div className="flex items-center justify-between pt-2 mt-1" style={{ borderTop: '1px solid var(--border)' }}>
                  <span className="font-semibold">Total</span>
                  <span className="font-serif text-2xl">{inr(charged?.total ?? totals.value.total)}</span>
                </div>
              </>
            )}
            {totals.error && <p className="text-sm" style={{ color: '#dc2626' }}>{totals.error}</p>}
          </div>
        </div>
      </div>

      {/* ── References ────────────────────────────────────────────────── */}
      <div className="card">
        <button type="button" className="w-full flex items-center justify-between" onClick={() => setShowRefs(v => !v)}>
          <span className="font-semibold text-sm">Reference numbers <span className="font-normal" style={{ color: 'var(--text-muted)' }}>— PO, work order, e-way bill…</span></span>
          {showRefs ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {showRefs && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-3">
            {REFS.map(r => (
              <div key={r.key}>
                <label className="label">{r.label}</label>
                <input className="input h-9 text-sm" value={refs[r.key] ?? ''} placeholder={r.placeholder} maxLength={100}
                  onChange={e => setRefs(x => ({ ...x, [r.key]: e.target.value }))} />
              </div>
            ))}
          </div>
        )}
      </div>

      {unregistered && taxCharged && type === 'TAX_INVOICE' && (
        <Notice tone="amber">Your company has no GSTIN yet. You can save this draft, but add your GSTIN in <Link href="/settings/company" className="underline">Settings → Company</Link> before issuing invoices that charge GST.</Notice>
      )}

      {issuedEdit && (
        <div className="card space-y-2" data-testid="issued-edit-reason">
          <label className="label" htmlFor="edit-reason">Why is it being changed? <span style={{ color: 'var(--text-muted)' }}>(optional — kept with the change)</span></label>
          <input id="edit-reason" className="input h-10" maxLength={300} value={editReason} onChange={e => setEditReason(e.target.value)}
            placeholder="e.g. Customer asked for 12 bags instead of 10" />
        </div>
      )}

      {/* ── Actions ───────────────────────────────────────────────────── */}
      <div className="sticky bottom-0 z-20 -mx-5 md:-mx-6 -mb-5 md:-mb-6 px-5 md:px-6 py-3 flex items-center justify-between gap-3 flex-wrap"
        style={{ background: 'var(--bg-elevated)', borderTop: '1px solid var(--border)' }}>
        <p className="text-sm" style={{ color: problems.length || sendProblem ? '#d97706' : 'var(--text-muted)' }}>
          {problems.length ? problems[0] : sendProblem ?? (totals.value ? `${type === 'TAX_INVOICE' ? 'Invoice' : DOC_LABEL[type]} total ${inr(totals.value.total)}` : '')}
        </p>
        <div className="flex items-center gap-2">
          <button className="btn-secondary h-10" onClick={() => router.back()}>Cancel</button>
          <button className={issuedEdit ? 'btn-primary h-10' : 'btn-secondary h-10'} onClick={() => save.mutate('view')} disabled={problems.length !== 0 || save.isPending}
            data-testid="inv-save">
            {save.isPending ? 'Saving…' : issuedEdit ? 'Save changes' : editing ? 'Save draft' : 'Save as draft'}
          </button>
          <button className={issuedEdit ? 'btn-secondary h-10' : 'btn-primary h-10'} onClick={() => save.mutate('send')} disabled={problems.length !== 0 || !!sendProblem || save.isPending}>
            {issuedEdit ? 'Save and send again' : 'Save and send'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span style={{ color: strong ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: strong ? 600 : undefined }}>{label}</span>
      <span className={`font-mono${strong ? ' font-semibold' : ''}`}>{value}</span>
    </div>
  )
}

/**
 * A line's description apart from the item's name — size, flavour, model, what the work covers — printed in italics
 * under the name (several lines allowed). Hidden behind "Add description" until there is one.
 */
export function LineDescription({ id, n, value, onChange }: { id: string; n: number; value?: string | null; onChange: (v: string | undefined) => void }) {
  if (value == null) {
    return (
      <button type="button" className="text-xs mt-1 inline-flex items-center gap-1" style={{ color: 'var(--accent, #2563eb)' }} data-testid="line-add-about"
        onClick={() => { onChange(''); requestAnimationFrame(() => document.getElementById(id)?.focus()) }}>
        <Plus size={12} />Add description
      </button>
    )
  }
  return (
    <div className="max-w-3xl">
      <textarea id={id} className="input text-sm" rows={Math.min(6, Math.max(2, value.split('\n').length))} maxLength={2000} value={value}
        placeholder="Description — size, flavour, model, what the work covers… (prints in italics under the name)"
        aria-label={`Line ${n} description`} data-testid="line-about" onChange={e => onChange(e.target.value)} />
      <div className="flex items-center justify-between text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
        <button type="button" className="underline" onClick={() => onChange(undefined)}>Remove description</button>
        {value.length > 1800 && <span>{2000 - value.length} characters left</span>}
      </div>
    </div>
  )
}

export function Notice({ tone, children }: { tone: 'amber' | 'red' | 'blue'; children: React.ReactNode }) {
  const c = tone === 'red' ? '#dc2626' : tone === 'blue' ? '#2563eb' : '#d97706'
  return (
    <div className="flex items-start gap-2 text-sm rounded-xl px-3 py-2.5" style={{ background: `${c}14`, border: `1px solid ${c}40`, color: 'var(--text-primary)' }}>
      <AlertTriangle size={15} style={{ color: c, flexShrink: 0, marginTop: 2 }} />
      <div>{children}</div>
    </div>
  )
}

/**
 * A sale of medicines on prescription: the patient and the prescriber. For Schedule H1 and X medicines they go in
 * the Schedule H1 register (Rule 65, Drugs and Cosmetics Rules, 1945) and are needed to send the bill; for Schedule H
 * they are optional. A buyer with a drug licence (a chemist or hospital) needs none.
 */
function PrescriptionBox({ rx, set, customerName, forRegister, missing, licence, medicines }: {
  rx: Prescription; set: (k: keyof Prescription, v: string) => void; customerName?: string; forRegister: boolean
  missing: string[]; licence: string | null; medicines: string[]
}) {
  const req = (k: string) => forRegister && missing.includes(k)
  const field = (k: keyof Prescription, label: string, opts: { need?: string; placeholder?: string; max: number; wide?: boolean; type?: string }) => (
    <div className={opts.wide ? 'md:col-span-2' : ''}>
      <label className={`label${forRegister && opts.need ? ' label-required' : ''}`} htmlFor={`rx-${k}`}>{label}</label>
      <input id={`rx-${k}`} className="input h-10" type={opts.type ?? 'text'} maxLength={opts.max} value={rx[k] ?? ''} placeholder={opts.placeholder}
        onChange={e => set(k, e.target.value)} aria-invalid={opts.need ? req(opts.need) : undefined}
        style={opts.need && req(opts.need) ? { borderColor: '#d97706' } : undefined} />
    </div>
  )
  return (
    <div className="mt-4 rounded-xl p-4 space-y-3" style={{ border: `1px solid ${forRegister ? 'rgba(217,119,6,.35)' : 'var(--border)'}`, background: 'var(--bg-surface)' }}
      data-testid="prescription">
      <div>
        <p className="font-semibold text-sm">Prescription</p>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          {licence !== null
            ? <>Sold to a licensed buyer{licence ? ` (drug licence ${licence})` : ''}: no prescription details are needed.</>
            : forRegister
              ? <>{medicines.join(', ')}: Schedule H1 and X sales go in the Schedule H1 register with the patient&apos;s name and the prescriber&apos;s
                  name and address (Rule 65, Drugs and Cosmetics Rules, 1945). Needed to send the bill; a draft can wait.</>
              : <>{medicines.join(', ')}: Schedule H medicines are sold only on a prescription. These details are optional.</>}
        </p>
      </div>
      {licence === null && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className={`label${forRegister ? ' label-required' : ''}`} htmlFor="rx-patientName">Patient</label>
            <input id="rx-patientName" className="input h-10" maxLength={200} value={rx.patientName ?? ''} onChange={e => set('patientName', e.target.value)}
              style={req("the patient's name") ? { borderColor: '#d97706' } : undefined} />
            {customerName && !rx.patientName?.trim() && (
              <button type="button" className="text-xs underline mt-1" style={{ color: 'var(--text-muted)' }} onClick={() => set('patientName', customerName)}>
                Same as the customer ({customerName})
              </button>
            )}
          </div>
          {field('prescriberName', "Doctor's name", { need: "the prescriber's name", placeholder: 'Dr …', max: 200 })}
          {field('prescriberRegNo', 'Registration no.', { placeholder: 'Medical council number', max: 50 })}
          {field('prescriberAddress', "Doctor's address", { need: "the prescriber's address", placeholder: 'Clinic or hospital, town', max: 500, wide: true })}
          <div className="grid grid-cols-2 gap-3">
            {field('reference', 'Prescription no.', { max: 100 })}
            {field('date', 'Dated', { max: 10, type: 'date' })}
          </div>
        </div>
      )}
    </div>
  )
}

/** Search the customer list; shows GSTIN and city to tell similar names apart. */
export function CustomerPicker({ value, onChange }: { value: Partial<Customer> | null; onChange: (c: Partial<Customer> | null) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const query = useDebounce(q, 250)
  const { data, isFetching } = useQuery({ queryKey: ['customer-search', query], queryFn: () => crmApi.customers.list({ q: query || undefined, size: 8 }), enabled: open })
  const results = data?.content ?? []

  if (value?.id) {
    return (
      <div className="flex items-center justify-between rounded-xl px-3 py-2.5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
        <div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Bill to</p>
          <p className="font-semibold">{value.name}</p>
        </div>
        <button type="button" className="btn-ghost h-8 text-sm" onClick={() => { onChange(null); setQ(''); setOpen(true) }}>Change</button>
      </div>
    )
  }
  return (
    <div className="relative">
      <label className="label label-required">Customer</label>
      <input className="input h-10" value={q} placeholder="Search by name, phone, email or GSTIN…" onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={e => { setQ(e.target.value); setOpen(true) }} aria-autocomplete="list" />
      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-xl overflow-hidden" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', boxShadow: 'var(--shadow-modal)' }}>
          {results.map(c => (
            <button type="button" key={c.id} className="w-full text-left px-3 py-2 hover:opacity-90" style={{ borderBottom: '1px solid var(--border)' }}
              onMouseDown={e => e.preventDefault()} onClick={() => { onChange(c); setOpen(false) }}>
              <p className="text-sm font-medium">{c.name}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{[c.gstin, c.city, c.state].filter(Boolean).join(' · ') || c.email || '—'}</p>
            </button>
          ))}
          {!isFetching && results.length === 0 && (
            <div className="px-3 py-3 text-sm" style={{ color: 'var(--text-muted)' }}>
              No customers found. <Link href="/crm/customers" className="underline">Add a customer</Link> first.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

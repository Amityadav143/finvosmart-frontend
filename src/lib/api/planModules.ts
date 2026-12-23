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

import { api } from './client'
import { SELF_SERVE_PLANS } from '@/lib/billing/plans'
import type { PlanModule, CustomQuote } from '@/types'

// ── Synchronous quote calculation (primary path) ──────────────────────────────
export function calculateQuote(selectedKeys: string[], users: number): CustomQuote {
  const selected = STATIC_MODULES.filter(m => selectedKeys.includes(m.module_key) && !m.is_core && !m.coming_soon)
  const breakdown = selected.map(m => {
    const lineTotal = m.base_price_month + m.price_per_user * users
    return {
      moduleKey: m.module_key,
      displayName: m.display_name,
      basePrice: m.base_price_month,
      perUserPrice: m.price_per_user,
      lineTotal,
    }
  })
  const price = customPrice(selected, users)
  const annualTotal = price.annualPerMonth * 12
  return {
    monthlyTotal: price.monthly,
    annualTotal,
    annualMonthly: price.annualPerMonth,
    users,
    savingsIfAnnual: price.monthly * 12 - annualTotal,
    minimumApplied: price.floor,
    breakdown,
  }
}

/** Custom plans start where the plans do: ₹299 a month billed monthly — ₹249 billed yearly. */
export const MIN_CUSTOM_MONTHLY = 299
/** Billed yearly, a custom plan is two months free, as the plans are: ten months' price for twelve. */
export const PAID_MONTHS_A_YEAR = 10

/**
 * The smallest plan bought online that has a module (PlanRules.PLANS): billing, GST, stock, purchases, accounts and CRM
 * on every plan; payroll and HR, expense claims, projects and the online store from Starter; WhatsApp, the GST credit
 * check, bank matching, recurring invoices and the TDS register from Growth.
 */
export const MODULE_PLAN: Record<string, 'ESSENTIALS' | 'STARTER' | 'GROWTH'> = {
  FINANCE: 'ESSENTIALS', INVOICING: 'ESSENTIALS', PROCUREMENT: 'ESSENTIALS', INVENTORY: 'ESSENTIALS', CRM: 'ESSENTIALS', REPORTS: 'ESSENTIALS',
  STORE: 'STARTER', HRMS: 'STARTER', PROJECTS: 'STARTER', EXPENSE: 'STARTER',
  WHATSAPP: 'GROWTH', GST_RECON: 'GROWTH', BANK_RECON: 'GROWTH', SUBSCRIPTIONS: 'GROWTH', TDS: 'GROWTH',
}

/** A custom plan's price a month (₹, before GST): billed monthly, and a month when billed yearly; floor: raised to where plans start. */
export interface CustomPrice { monthly: number; annualPerMonth: number; floor: boolean }

/** The modules' prices (with their per-user prices for the users), at least the entry price; billed yearly, two months free. */
export function customPrice(modules: { base_price_month: number; price_per_user: number }[], users: number): CustomPrice {
  if (!modules.length) return { monthly: 0, annualPerMonth: 0, floor: false }      // nothing chosen yet: nothing to pay
  const sum = modules.reduce((s, m) => s + m.base_price_month + m.price_per_user * users, 0)
  const monthly = Math.max(Math.round(sum), MIN_CUSTOM_MONTHLY)
  return { monthly, annualPerMonth: Math.round(monthly * PAID_MONTHS_A_YEAR / 12), floor: sum < MIN_CUSTOM_MONTHLY }
}

/**
 * The smallest plan bought online that has every module chosen, for this many users, when it costs no more a month than
 * building the plan — so nobody pays more for less. Null when none does (a module no plan has, too many users, or a
 * plan dearer than the modules).
 */
export function planCovering(keys: string[], users: number, monthly: number): (typeof SELF_SERVE_PLANS)[number] | null {
  const order = ['ESSENTIALS', 'STARTER', 'GROWTH'] as const
  let need = 0
  for (const k of keys) {
    const p = MODULE_PLAN[k]
    if (!p) return null
    need = Math.max(need, order.indexOf(p))
  }
  for (let i = need; i < order.length; i++) {
    const p = SELF_SERVE_PLANS.find(x => x.code === order[i])
    if (p && users <= p.maxUsers) return p.monthly <= monthly ? p : null
  }
  return null
}

// ── Async API calls (for future server-side validation) ───────────────────────
export const planModulesApi = {
  getAll: async (): Promise<PlanModule[]> => {
    try {
      const res = await api.get<{ data: PlanModule[] }>('/plan-modules')
      return res.data.data
    } catch {
      return STATIC_MODULES
    }
  },

  getQuote: async (modules: string[], users: number): Promise<CustomQuote> => {
    try {
      const res = await api.post<{ data: CustomQuote }>('/plan-modules/quote', { modules, users })
      return res.data.data
    } catch {
      return calculateQuote(modules, users)
    }
  },
}

// ── Static module catalog (mirrors DB seed, used for synchronous calculation) ─
export const STATIC_MODULES: PlanModule[] = [
  { module_key:'CORE',         display_name:'Core Platform',          description:'Dashboard, Settings, User Management, Multi-tenant auth',                   category:'CORE',  base_price_month:0,    price_per_user:0,   min_users:1, is_core:true,  sort_order:1,  icon_name:'LayoutDashboard', accent_color:'#E9C46A' },
  { module_key:'HRMS',         display_name:'HRMS',                   description:'Employees, Attendance, Leave Management, Payroll Processing',               category:'ERP',   base_price_month:499, price_per_user:19,  min_users:1, is_core:false, sort_order:2,  icon_name:'Users',           accent_color:'#2563EB' },
  { module_key:'FINANCE',      display_name:'Finance & Accounting',   description:'Double-entry, P&L, Balance Sheet, Trial Balance, Journal Entries, fixed asset register with depreciation, 13-week cash-flow forecast', category:'ERP',   base_price_month:399, price_per_user:0,   min_users:1, is_core:false, sort_order:3,  icon_name:'DollarSign',      accent_color:'#16A34A' },
  { module_key:'INVOICING',    display_name:'Invoicing & GST',        description:'Tax Invoices, Quotations, Credit Notes, GST auto-calculation, Warranty claims from customers',              category:'ERP',   base_price_month:299, price_per_user:0,   min_users:1, is_core:false, sort_order:4,  icon_name:'FileText',        accent_color:'#E9C46A' },
  { module_key:'PROCUREMENT',  display_name:'Procurement',            description:'Purchase orders with approval, gate entry, goods receipts (GRN) with quality inspection, returns to suppliers, supplier bills read from their PDF or photo, matched to orders and receipts and held for payment when they do not match, warranty claims on suppliers, a supplier rating, and TDS on payments', category:'ERP',   base_price_month:299, price_per_user:0,   min_users:1, is_core:false, sort_order:5,  icon_name:'ShoppingCart',    accent_color:'#EA580C' },
  { module_key:'INVENTORY',    display_name:'Inventory',              description:'Item master; stock that moves with invoices and bills, a running ledger, low-stock reorders',               category:'ERP',   base_price_month:299, price_per_user:0,   min_users:1, is_core:false, sort_order:6,  icon_name:'Boxes',           accent_color:'#0D9488' },
  { module_key:'STORE',        display_name:'Store — POS & online store', description:'Counter billing with barcode scanning and shift close, an online store for pickup and delivery orders, and stock by godown', category:'ERP',   base_price_month:299, price_per_user:0,   min_users:1, is_core:false, sort_order:6,  icon_name:'Store',           accent_color:'#0D9488' },
  { module_key:'CRM',          display_name:'CRM',                    description:'Kanban pipeline, Customer directory, Win-rate analytics',                   category:'ERP',   base_price_month:299, price_per_user:9,  min_users:1, is_core:false, sort_order:7,  icon_name:'TrendingUp',      accent_color:'#7C3AED' },
  { module_key:'PROJECTS',     display_name:'Projects',               description:'Projects with client, dates, budget and status',                           category:'ERP',   base_price_month:199,  price_per_user:0,   min_users:1, is_core:false, sort_order:8,  icon_name:'FolderOpen',      accent_color:'#DB2777' },
  { module_key:'REPORTS',      display_name:'Analytics',              description:'Revenue, collections, ageing, top customers, headcount — with CSV export',                        category:'ERP',   base_price_month:199,  price_per_user:0,   min_users:1, is_core:false, sort_order:9,  icon_name:'BarChart3',       accent_color:'#2563EB' },
  { module_key:'AI_CASHFLOW',  display_name:'ARIS — Cash Flow AI',    description:'Customer risk scoring and AI insights, beyond the 13-week forecast that comes with Finance', category:'AI',    base_price_month:599, price_per_user:0,   min_users:1, is_core:false, sort_order:10, icon_name:'Brain',           accent_color:'#8B5CF6', coming_soon:true },
  { module_key:'WHATSAPP',     display_name:'WhatsApp Hub',           description:'Invoices and payment reminders on WhatsApp with a pay link',       category:'AI',    base_price_month:399, price_per_user:0,   min_users:1, is_core:false, sort_order:11, icon_name:'MessageCircle',   accent_color:'#16A34A' },
  { module_key:'WELLNESS',     display_name:'Wellness AI',            description:'Employee burnout risk, department heat map, pulse surveys',                 category:'AI',    base_price_month:299, price_per_user:0,   min_users:1, is_core:false, sort_order:13, icon_name:'Heart',           accent_color:'#DB2777', coming_soon:true },
  { module_key:'GST_RECON',    display_name:'GST credit check',       description:'Upload GSTR-2B and match it with your bills; credit at risk flagged',           category:'AI',    base_price_month:399, price_per_user:0,   min_users:1, is_core:false, sort_order:14, icon_name:'RefreshCw',       accent_color:'#0D9488' },
  { module_key:'VOICE',        display_name:'BharatVoice',            description:'Vernacular voice commands in 5 Indian languages via Whisper AI',            category:'AI',    base_price_month:399, price_per_user:0,   min_users:1, is_core:false, sort_order:15, icon_name:'Mic',             accent_color:'#EA580C', coming_soon:true },
  { module_key:'BANK_RECON',   display_name:'Bank Reconciliation',    description:'Match any bank statement (CSV, Excel, OFX) to invoices and bills',        category:'SMART', base_price_month:199,  price_per_user:0,   min_users:1, is_core:false, sort_order:16, icon_name:'Building2',       accent_color:'#2563EB' },
  { module_key:'EXPENSE',      display_name:'Expense Claims',         description:'Staff spends with receipts, approved in full or in part and reimbursed — posted to your books with the GST credit', category:'SMART', base_price_month:199,  price_per_user:0,   min_users:1, is_core:false, sort_order:17, icon_name:'CreditCard',      accent_color:'#16A34A' },
  { module_key:'PORTAL',       display_name:'Client Portal',          description:'Self-service portal: invoices, UPI pay, disputes, statements',              category:'SMART', base_price_month:199,  price_per_user:0,   min_users:1, is_core:false, sort_order:18, icon_name:'Globe',           accent_color:'#7C3AED', coming_soon:true },
  { module_key:'SUBSCRIPTIONS',display_name:'Recurring Invoices',     description:'Invoices raised on a schedule — kept as drafts, issued, or issued and emailed with a pay link', category:'SMART', base_price_month:199,  price_per_user:0,   min_users:1, is_core:false, sort_order:19, icon_name:'RefreshCw',       accent_color:'#0D9488' },
  { module_key:'TDS',          display_name:'TDS Tracker',            description:'TDS worked out on supplier bills by section, with a register and due dates',   category:'SMART', base_price_month:149,  price_per_user:0,   min_users:1, is_core:false, sort_order:20, icon_name:'DollarSign',      accent_color:'#B45309' },
  { module_key:'FORECAST',     display_name:'Demand Forecasting',     description:'AI stockout prediction, auto-generate draft purchase orders',              category:'SMART', base_price_month:199,  price_per_user:0,   min_users:1, is_core:false, sort_order:21, icon_name:'Package2',        accent_color:'#DB2777', coming_soon:true },
  { module_key:'ESIGN',        display_name:'Aadhaar eSign',          description:'IT Act 2000 compliant digital signing, multi-party, audit trail',          category:'SMART', base_price_month:299, price_per_user:0,   min_users:1, is_core:false, sort_order:22, icon_name:'PenLine',         accent_color:'#EA580C', coming_soon:true },
  { module_key:'AUTOMATIONS',  display_name:'Event-triggered rules',  description:'If-this-then-that rules that act the moment something happens (scheduled automations come with every plan)', category:'SMART', base_price_month:199,  price_per_user:0,   min_users:1, is_core:false, sort_order:23, icon_name:'Activity',        accent_color:'#64748B', coming_soon:true },
]

export const CATEGORY_LABELS: Record<string, string> = {
  CORE:  'Core (Always Free)',
  ERP:   'ERP Modules',
  AI:    'Automation & AI',
  SMART: 'Smart Tools',
}

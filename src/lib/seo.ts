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
 * SEO single source of truth: every public page's title, description, canonical
 * URL, social preview, sitemap entry and schema.org data comes from here, so they
 * can't drift apart. Tests in tests/run_tests.py validate this file (lengths,
 * uniqueness, prices vs the pricing page, FAQ vs the landing page, JSON-LD).
 */
import type { Metadata } from 'next'

export const SITE = {
  name: 'Finvosmart',
  alternateNames: ['Finvo Smart', 'Finvosmart ERP'],
  url: 'https://finvosmart.com',
  legalName: 'Navgrow Engineering Service Pvt. Ltd.',
  cin: 'U29302WB2025PTC281015',
  email: 'contact@finvosmart.com',
  locale: 'en_IN',
  language: 'en-IN',
  logo: '/android-chrome-512x512.png',
  ogImage: {
    url: '/og-image.png', width: 1200, height: 630,
    alt: 'Finvosmart — GST billing, accounting and HRMS software for Indian businesses',
  },
  // Only profiles that actually exist. Add more as they go live.
  sameAs: ['https://www.linkedin.com/company/finvosmart'],
} as const

export type PageKey = 'home' | 'features' | 'pricing' | 'customPlan' | 'about' | 'contact' | 'login'
  | 'gstBilling' | 'eInvoicing' | 'gstCalculator' | 'register' | 'privacy' | 'terms' | 'switchToCloud' | 'developers' | 'gstinChecker' | 'gstInvoiceFormat'
  | 'accountingSoftware' | 'payrollSoftware' | 'hrmsSoftware' | 'gstDueDates' | 'freeTools' | 'hindiHome'
  | 'posBilling' | 'onlineStore' | 'inventorySoftware' | 'purchaseSoftware' | 'warrantySoftware' | 'erpSoftware' | 'msmeCalculator'

export interface PageSeo {
  path: string
  label: string
  title: string
  absoluteTitle: boolean   // true = shown as-is; false = gets the " | Finvosmart" suffix
  description: string      // 100–155 chars so Google shows it in full
  priority: number
  changeFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly'
  ogImage?: string        // page-specific 1200×630 share image in public/ (default: SITE.ogImage)
  lang?: 'hi-IN'          // the page's language when it isn't English (en-IN)
  parent?: PageKey        // the hub page it sits under, for breadcrumbs (default: home)
}

/**
 * The Indian financial year (April to March) a moment falls in, as "2026-27" — in India's time zone,
 * so it turns over at midnight IST on 1 April. Pages that name the year read it when they render.
 */
export function fyLabel(at: Date = new Date()): string {
  const ist = new Date(at.getTime() + 330 * 60_000)
  const start = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

/** Indexable public pages. Titles ≤ 60 chars incl. suffix; descriptions ≤ 155. */
export const PAGES: Record<PageKey, PageSeo> = {
  home: { path: "/", label: "Home", title: "Finvosmart — GST Billing & Accounting Software for India", absoluteTitle: true,
    description: "All-in-one business software for Indian SMEs: GST billing and returns, accounting, payroll, HRMS, CRM and inventory. Start a free trial.",
    priority: 1.0, changeFrequency: "weekly" },
  features: { path: "/features", label: "Features", title: "Features — GST Billing, Accounting & Payroll", absoluteTitle: false,
    description: "Every Finvosmart module: GST invoicing and returns, purchases, accounting, a 13-week cash-flow forecast, TDS, payroll, HRMS, CRM and inventory.",
    priority: 0.9, changeFrequency: "monthly" },
  pricing: { path: "/pricing", label: "Pricing", title: "Pricing — GST Billing & Accounting from ₹249/mo", absoluteTitle: false,
    description: "Plans from ₹249 a month billed yearly: GST billing, accounts, stock and POS. We import your data free, with a setup call. 14-day free trial, no card.",
    priority: 0.9, changeFrequency: "weekly" },
  customPlan: { path: "/custom-plan", label: "Custom Plan", title: "Custom Plan — Pay Only for the Modules You Use", absoluteTitle: false,
    description: "Pick only the Finvosmart modules your business needs — GST billing, accounting, HRMS, CRM or inventory — and pay for nothing else.",
    priority: 0.8, changeFrequency: "monthly" },
  about: { path: "/about", label: "About", title: "About Us — Built in India for Indian Businesses", absoluteTitle: false,
    description: "Finvosmart is built in India to give every Indian business one affordable platform for GST billing, accounting, purchasing, stock, payroll and HR.",
    priority: 0.6, changeFrequency: "monthly" },
  contact: { path: "/contact", label: "Contact", title: "Contact Us — Book a Free Demo", absoluteTitle: false,
    description: "Talk to the Finvosmart team: book a free demo, have your data imported free, or ask about pricing. On WhatsApp, phone or email, in English and Hindi.",
    priority: 0.7, changeFrequency: "monthly" },
  login: { path: "/login", label: "Sign In", title: "Sign In", absoluteTitle: false,
    description: "Sign in to your Finvosmart account to manage GST billing, accounting, HRMS and more for your business.",
    priority: 0.3, changeFrequency: "yearly" },
  gstBilling: { path: "/gst-billing-software", label: "GST Billing Software", title: "GST Billing Software for Indian Businesses", absoluteTitle: false,
    description: "Create GST invoices with CGST, SGST and IGST, HSN codes and UPI pay links, then prepare GSTR-1 and GSTR-3B — built for Indian SMEs.",
    ogImage: "/og/gst-billing-software.png", priority: 0.9, changeFrequency: "monthly" },
  eInvoicing: { path: "/e-invoicing-software", label: "E-Invoice & E-Way Bill", title: "E-Invoice & E-Way Bill Rules for GST (2026)", absoluteTitle: false,
    description: "Who must e-invoice in 2026, the 30-day reporting rule, how e-invoices differ from e-way bills, and how Finvosmart keeps invoices ready for the IRP.",
    ogImage: "/og/e-invoicing-software.png", priority: 0.8, changeFrequency: "monthly" },
  gstCalculator: { path: "/gst-calculator", label: "GST Calculator", parent: "freeTools", title: "GST Calculator — Free, with GST 2.0 Rates", absoluteTitle: false,
    description: "Free GST calculator with the latest GST 2.0 rates (5%, 18%, 40%). Add or remove GST and split it into CGST, SGST or IGST instantly. No sign-up needed.",
    ogImage: "/og/gst-calculator.png", priority: 0.9, changeFrequency: "monthly" },
  register: { path: "/register", label: "Sign Up", title: "Sign Up — Start Your 14-Day Free Trial", absoluteTitle: false,
    description: "Create your Finvosmart account in a minute and try GST billing, accounting, inventory, CRM, HR and payroll for 14 days — free, no credit card needed.",
    priority: 0.7, changeFrequency: "yearly" },
  privacy: { path: "/privacy", label: "Privacy Policy", title: "Privacy Policy", absoluteTitle: false,
    description: "How Finvosmart collects, uses and protects your personal data, and how to exercise your rights under India's Digital Personal Data Protection Act.",
    priority: 0.3, changeFrequency: "yearly" },
  terms: { path: "/terms", label: "Terms of Service", title: "Terms of Service", absoluteTitle: false,
    description: "The terms for using Finvosmart: your account and company code, the free trial, your data, acceptable use, liability, and how disputes are handled.",
    priority: 0.3, changeFrequency: "yearly" },
  switchToCloud: { path: "/switch-to-cloud-accounting", label: "Switch to Cloud Accounting", title: "Switch to Cloud Accounting — We Move Your Data", absoluteTitle: false,
    description: "Moving your books from desktop software or Excel? We import your data free. Finvosmart posts every GST invoice to the ledger and runs in your browser.",
    ogImage: "/og/switch-to-cloud-accounting.png", priority: 0.9, changeFrequency: "monthly" },
  developers: { path: "/developers", label: "Developers", title: "API Documentation for Developers", absoluteTitle: false,
    description: "Connect your systems to Finvosmart: sign in with tokens, create GST invoices, sync customers and items, read your books and verify webhook signatures.",
    priority: 0.5, changeFrequency: "monthly" },
  gstinChecker: { path: "/gstin-checker", label: "GSTIN Checker", parent: "freeTools", title: "GSTIN Checker \u2014 Validate a GST Number Free", absoluteTitle: false,
    description: "Check if a GST number (GSTIN) is valid: format, state code, PAN and check digit. Free, instant and private \u2014 nothing leaves your browser.",
    ogImage: "/og/gstin-checker.png", priority: 0.8, changeFrequency: "yearly" },
  gstInvoiceFormat: { path: "/gst-invoice-format", label: "GST Invoice Format", parent: "freeTools", title: "GST Invoice Format — Free Excel & PDF Template", absoluteTitle: false,
    description: "Free GST invoice format in Excel and PDF with every field Rule 46 requires. CGST, SGST and IGST calculate automatically. No sign-up needed.",
    ogImage: "/og/gst-invoice-format.png", priority: 0.8, changeFrequency: "yearly" },
  accountingSoftware: { path: "/accounting-software", label: "Accounting Software", title: "Online Accounting Software for Small Business", absoluteTitle: false,
    description: "Double-entry books that keep themselves: invoices, bills, payroll and payments post to your ledgers, with Trial Balance, P&L and Balance Sheet.",
    ogImage: "/og/accounting-software.png", priority: 0.9, changeFrequency: "monthly" },
  payrollSoftware: { path: "/payroll-software", label: "Payroll Software", title: "Payroll Software with PF, ESI, TDS & Payslips", absoluteTitle: false,
    description: "Monthly payroll under India's labour codes: pay from attendance, PF, ESI, professional tax and TDS, payslips, and the ECR, ESI and bank files.",
    ogImage: "/og/payroll-software.png", priority: 0.9, changeFrequency: "monthly" },
  hrmsSoftware: { path: "/hrms-software", label: "HRMS Software", title: "HRMS Software — Attendance, Leave & Payroll", absoluteTitle: false,
    description: "Employee records, a monthly attendance register, leave approvals, payroll, hiring and performance reviews in one HR system for Indian SMEs.",
    ogImage: "/og/hrms-software.png", priority: 0.8, changeFrequency: "monthly" },
  posBilling: { path: "/pos-billing-software", label: "POS Billing Software", title: "POS Billing Software for Retail Shops in India", absoluteTitle: false,
    description: "Bill at the counter with a barcode scanner: cash, UPI QR and card, GST receipts on 58 or 80 mm paper, returns, and a shift close that counts the drawer.",
    ogImage: "/og/pos-billing-software.png", priority: 0.9, changeFrequency: "monthly" },
  onlineStore: { path: "/online-store-builder", label: "Online Store", title: "Online Store for Your Shop — Pickup & Delivery", absoluteTitle: false,
    description: "Put your shop online with your own link: items with photos, prices with GST and live stock. Customers order for pickup or delivery; bill each in one step.",
    ogImage: "/og/online-store-builder.png", priority: 0.8, changeFrequency: "monthly" },
  inventorySoftware: { path: "/inventory-management-software", label: "Inventory Software", title: "Inventory Management Software with Godowns", absoluteTitle: false,
    description: "Stock that moves with every invoice and bill, kept by godown with batches and expiry. Transfers with challans, material issues and stock counts that post.",
    ogImage: "/og/inventory-management-software.png", priority: 0.9, changeFrequency: "monthly" },
  purchaseSoftware: { path: "/purchase-management-software", label: "Purchase Software", title: "Purchase Management Software with GRN", absoluteTitle: false,
    description: "Purchase orders, gate entry, goods receipts (GRN) with quality inspection, returns with challans, and supplier bills matched to the order and receipt.",
    ogImage: "/og/purchase-management-software.png", priority: 0.9, changeFrequency: "monthly" },
  erpSoftware: { path: "/erp-software", label: "ERP Software", title: "Cloud ERP Software for SMEs in India", absoluteTitle: false,
    description: "One cloud ERP for Indian SMEs: GST billing, accounts, purchasing, stock by godown, POS, payroll and HR from one set of books. 14-day free trial.",
    ogImage: "/og/erp-software.png", priority: 0.9, changeFrequency: "monthly" },
  warrantySoftware: { path: "/warranty-management-software", label: "Warranty Software", title: "Warranty Claim Management Software", absoluteTitle: false,
    description: "Register warranty claims against the invoice, repair, replace or credit them, and pass each claim on to the supplier, with challans and credit notes.",
    ogImage: "/og/warranty-management-software.png", priority: 0.8, changeFrequency: "monthly" },
  msmeCalculator: { path: "/msme-payment-calculator", label: "MSME Payment Calculator", parent: "freeTools", title: "MSME Payment Due Date Calculator (45-Day Rule)", absoluteTitle: false,
    description: "The last day to pay a micro or small supplier under the MSMED Act's 45-day rule, and the interest for paying late. Free, no sign-up.",
    ogImage: "/og/msme-payment-calculator.png", priority: 0.8, changeFrequency: "monthly" },
  freeTools: { path: "/free-gst-tools", label: "Free GST Tools", title: "Free GST Tools for Indian Businesses", absoluteTitle: false,
    description: "Free tools, no sign-up: GST calculator, GSTIN checker, GST invoice format in Excel and PDF, GST, TDS, PF and ESI due dates, and the MSME 45-day rule.",
    ogImage: "/og/free-gst-tools.png", priority: 0.8, changeFrequency: "monthly" },
  // The year in the title and description follows the calendar (read when the page renders).
  gstDueDates: { path: "/gst-due-dates", label: "GST Due Dates", parent: "freeTools", absoluteTitle: false,
    get title() { return `GST Due Dates ${fyLabel()} — GSTR-1, GSTR-3B & More` },
    get description() { return `Every GST return due date for FY ${fyLabel()}: GSTR-1, GSTR-3B, QRMP, CMP-08 and GSTR-9, plus TDS, PF, ESI and advance tax. Free calendar file.` },
    ogImage: "/og/gst-due-dates.png", priority: 0.8, changeFrequency: "monthly" },
  hindiHome: { path: "/hi", label: "हिंदी", lang: "hi-IN", title: "Finvosmart — GST बिलिंग, अकाउंटिंग और पेरोल सॉफ्टवेयर", absoluteTitle: true,
    description: "भारतीय छोटे और मझोले व्यवसायों के लिए एक ही सॉफ्टवेयर: GST बिलिंग और रिटर्न, अकाउंटिंग, पेरोल, HR, CRM और इन्वेंटरी। 14 दिन मुफ़्त आज़माएँ।",
    ogImage: "/og/hi.png", priority: 0.7, changeFrequency: "monthly" },
}

/**
 * When each page's content last changed (YYYY-MM-DD). Bump a page's date when you edit it:
 * the sitemap reports it as <lastmod>, and search engines only trust a lastmod that changes
 * when the content does — not on every deploy. Privacy and terms must equal LEGAL_VERSION.
 */
export const CONTENT_UPDATED: Record<PageKey, string> = {
  home: '2026-12-22', features: '2026-12-22', pricing: '2026-12-22', customPlan: '2026-12-22',
  about: '2026-11-21', contact: '2026-12-14', login: '2026-10-21', register: '2026-12-14',
  privacy: '2026-12-22', terms: '2026-12-22',   // must equal LEGAL_VERSION (validated)
  gstBilling: '2026-12-14', eInvoicing: '2026-12-08', gstCalculator: '2026-10-21',
  switchToCloud: '2026-12-14', developers: '2026-12-22', gstinChecker: '2026-10-21',
  gstInvoiceFormat: '2026-10-21', accountingSoftware: '2026-12-14', payrollSoftware: '2026-12-14',
  hrmsSoftware: '2026-12-14', freeTools: '2026-12-08', gstDueDates: '2026-10-21', hindiHome: '2026-12-14',
  posBilling: '2026-12-14', onlineStore: '2026-12-14', inventorySoftware: '2026-12-14', purchaseSoftware: '2026-12-14', warrantySoftware: '2026-12-14', erpSoftware: '2026-12-14',
  msmeCalculator: '2026-12-08',
}

/** Plan prices (₹ per month). Must match the pricing page — a test checks this. The first is the lowest ("from"). */
export const PLANS = [
  { name: 'Essentials', monthly: 299,   annual: 249,   users: 'Up to 3 users · 1 branch' },
  { name: 'Starter',    monthly: 899,   annual: 749,   users: 'Up to 10 users · 1 branch' },
  { name: 'Growth',     monthly: 2399,  annual: 1999,  users: 'Up to 50 users · Multi-branch' },
  { name: 'Enterprise', monthly: 5999,  annual: 4999,  users: 'Unlimited users & branches' },
] as const

/** Landing-page FAQ. Rendered by the page AND used for FAQPage schema, so they always match. */
export const HOME_FAQ: ReadonlyArray<{ q: string; a: string }> = [
  // first, the one-sentence answer search engines and AI assistants quote when asked what Finvosmart is
  { q: "What is Finvosmart?", a: "Finvosmart is cloud ERP software for Indian small and medium businesses: GST billing and returns, accounting, purchasing with gate entry and goods receipts, warranty claims, stock kept by godown, counter billing, an online store, payroll and HR in one web app. Plans start at ₹249 a month billed annually, with a 14-day free trial and no credit card." },
  { q: "How is Finvosmart different from desktop accounting software?", a: "Desktop accounting software keeps your books on one computer. Finvosmart is a cloud business platform — accounting plus GST returns, purchases, payroll, HRMS, CRM, inventory and projects — all connected and open from anywhere, on any device, for everyone you allow." },
  { q: "Is my data secure and GST-compliant?", a: "Invoices carry every detail GST law requires, and GSTR-1 and GSTR-3B are prepared from your own books. Data travels over HTTPS, payment-gateway keys are stored encrypted, access is controlled by roles, and every change to the books is kept in an append-only audit trail. Direct e-invoice (IRN) and e-way bill generation is coming soon." },
  { q: "Can I migrate from my existing software?", a: "Yes, and our team does it for you, free, on every plan: send us your customers, suppliers, items, employees, opening balances and unpaid invoices and bills — as Excel sheets or what your current software exports — and we import them. Or import them yourself from Excel: every file is checked and previewed before anything is saved." },
  { q: "Do you support multiple branches and GSTINs?", a: "Branches, yes — Growth and Enterprise plans support as many branches and departments as you need. Each company in FINVOSMART files under one GSTIN, so a business registered in several states sets up each GSTIN as its own company." },
  { q: "What kind of support do I get?", a: "Every plan, the free trial too, includes support on WhatsApp and email in working hours, in English and Hindi; a free setup call with our team, booked for the day and time that suit you (the earliest is the next working day); and the free import of your data. Growth gets priority support; Enterprise gets a dedicated account manager with an SLA." },
  { q: "Can enquiries from IndiaMART, JustDial and my ads come in by themselves?", a: "Yes, on every plan. Connect each source once in CRM → Lead sources: a form for your website (with a link and a QR code to print), IndiaMART (pulled every ten minutes with your CRM key, or pushed), JustDial, Google Ads lead forms, Facebook and Instagram lead ads (your page connected once), your WhatsApp Business number, enquiries you forward by email, an Excel import, or any other tool through the API. Each enquiry lands on your pipeline board with its source and goes to the person you choose, or to your team in turn; someone who asks again is added to their open lead, not entered twice." },
  { q: "Does Finvosmart have an AI assistant?", a: "Yes — “Ask Finvosmart” and the AI Copilot, on every plan. In the app it explains how to do things, step by step with a link to the page, in English, Hindi or Hinglish — typed or spoken. Once a company admin allows it, it also answers from the company's own figures — what customers owe, bills to pay, cash for the next 13 weeks, sales, profit and loss, the month's GST, stock to reorder, attendance and leave, leads, deliveries and projects — and never shows anyone more than their role and plan allow; each morning it sums up the day from your records. It can prepare a customer, a lead, a draft quotation or invoice, a purchase order or payment reminders for you to check — nothing is saved until you press Confirm. Most answers are worked out on Finvosmart's own servers, without sending your question anywhere." },
]

/** What Finvosmart does, in a line each: the software's schema.org featureList, and the facts given to AI assistants (llms-full.txt). */
export const FEATURES = [
  'GST invoicing with UPI payment links',
  'GST returns: GSTR-1, GSTR-3B and the GSTR-2B credit check',
  'Double-entry accounting: ledgers, Trial Balance, Profit & Loss and Balance Sheet',
  'Supplier bills, TDS and MSME payment dates',
  'Supplier invoices read into bills from a PDF, a GST e-invoice QR code or a photo',
  '13-week cash-flow forecast from your books, with the week cash would run short',
  'AI assistant that explains how to do things and, once allowed, answers from your own figures',
  'Payroll under the labour codes: PF, ESI, professional tax, TDS on salary and payslips',
  'HRMS: attendance register, leave, recruitment and performance reviews',
  'Bank statement matching and statements of account',
  'CRM with a drag-and-drop sales pipeline in your own stages, and quotations that become invoices',
  'Lead capture: a website form with link and QR code, IndiaMART, JustDial, Google Ads and Facebook/Instagram lead ads, WhatsApp, forwarded emails, Excel and an API — repeat enquiries added to the open lead',
  'Team tasks on a board, on leads, customers, projects and documents, with morning reminders',
  'Inventory that moves with invoices and supplier bills, kept by godown with transfers and stock counts; purchase orders',
  'Purchase store: gate entry, goods receipts (GRN) with quality inspection, returns to suppliers, and supplier bills matched to the order and receipt — held for payment when they don’t match',
  'Warranty claims from customers, passed on to the supplier the goods came from, with challans and credit notes',
  'Supplier rating from 1 to 100 on quality, delivery, price and how warranty claims are settled',
  'Projects with milestones, weekly timesheets with approval, and each project’s billing, costs and margin',
  'Contracts with their signed copy, renewal reminders before the notice period, billing plans and renewals',
  'Counter billing (POS) with barcode scanning, UPI QR, receipts and shift close',
  'An online store for each business: pickup and delivery orders that become GST invoices',
  'Invoice PDFs and bulk export',
]

/**
 * AI assistants and answer engines, named so it is plain they are welcome (a crawler reads only the group that names it,
 * so each group says the same): ChatGPT, Claude, Perplexity, Gemini, Copilot (Bing), Apple, Meta, Amazon, DuckDuckGo,
 * Mistral and Cohere — their search, their answers on a person's request, and what they learn from. Finvosmart's public
 * pages, llms.txt and llms-full.txt are written to be quoted correctly.
 */
export const AI_CRAWLERS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot',
  'Perplexity-User', 'Google-Extended', 'Bingbot', 'Applebot', 'Applebot-Extended', 'Meta-ExternalAgent', 'Amazonbot', 'DuckAssistBot',
  'MistralAI-User', 'cohere-ai', 'CCBot']

const SUFFIX = ' | Finvosmart'

export function absoluteUrl(path: string): string {
  return path === '/' ? `${SITE.url}/` : `${SITE.url}${path}`
}

export function fullTitle(key: PageKey): string {
  const p = PAGES[key]
  return p.absoluteTitle ? p.title : p.title + SUFFIX
}

/** The English homepage and its Hindi version point at each other (hreflang must be two-way). */
const LANGUAGE_PAIRS: Partial<Record<PageKey, Record<string, string>>> = {
  home: { 'en-IN': '/', 'hi-IN': '/hi', 'x-default': '/' },
  hindiHome: { 'en-IN': '/', 'hi-IN': '/hi', 'x-default': '/' },
}

/** hreflang alternates for a page: its language pair, or just itself in English. */
export function languagesFor(key: PageKey): Record<string, string> {
  const p = PAGES[key]
  return LANGUAGE_PAIRS[key] ?? { 'en-IN': p.path, 'x-default': p.path }
}

/**
 * Complete metadata for one page. Next.js REPLACES (doesn't merge) a parent's
 * openGraph/twitter when a page sets its own, so every page gets the full set
 * here — otherwise shared links on WhatsApp/LinkedIn lose their preview image.
 */
export function pageMetadata(key: PageKey): Metadata {
  const p = PAGES[key]
  const title = fullTitle(key)
  const image = p.ogImage
    ? { url: p.ogImage, width: 1200, height: 630, alt: `${p.label} — Finvosmart` }
    : { ...SITE.ogImage }
  const pair = LANGUAGE_PAIRS[key]
  return {
    title: p.absoluteTitle ? { absolute: p.title } : p.title,
    description: p.description,
    alternates: {
      canonical: p.path,
      languages: languagesFor(key),
    },
    openGraph: {
      type: 'website',
      locale: p.lang === 'hi-IN' ? 'hi_IN' : SITE.locale,
      ...(pair ? { alternateLocale: [p.lang === 'hi-IN' ? SITE.locale : 'hi_IN'] } : {}),
      siteName: SITE.name,
      url: absoluteUrl(p.path),
      title,
      description: p.description,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: p.description,
      images: [image.url],
    },
  }
}

// ── schema.org (JSON-LD) ─────────────────────────────────────────────────────
// Nodes reference each other by @id so search engines read one connected graph.

export type JsonLdNode = Record<string, unknown>

const ORG_ID = `${SITE.url}/#organization`
const WEBSITE_ID = `${SITE.url}/#website`
const SOFTWARE_ID = `${SITE.url}/#software`
const inr = (n: number) => n.toLocaleString('en-IN')

export function organizationSchema(): JsonLdNode {
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: SITE.name,
    alternateName: [...SITE.alternateNames],
    // The brand stands on its own here: the company's legal name and CIN are on the website's footer and legal pages
    // (as the Companies Act asks), kept out of search snippets — so a search for Finvosmart is about Finvosmart.
    url: absoluteUrl('/'),
    logo: { '@type': 'ImageObject', url: `${SITE.url}${SITE.logo}`, width: 512, height: 512 },
    image: `${SITE.url}${SITE.ogImage.url}`,
    description: PAGES.home.description,
    foundingDate: '2025',
    address: { '@type': 'PostalAddress', addressRegion: 'West Bengal', addressCountry: 'IN' },
    areaServed: { '@type': 'Country', name: 'India' },
    contactPoint: ['sales', 'customer support'].map(contactType => ({
      '@type': 'ContactPoint', contactType, email: SITE.email,
      areaServed: 'IN', availableLanguage: ['English', 'Hindi'],
    })),
    sameAs: [...SITE.sameAs],
  }
}

/** Drives the site name Google shows above results; must be on the homepage. */
export function websiteSchema(): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: absoluteUrl('/'),
    name: SITE.name,
    alternateName: [...SITE.alternateNames],
    description: PAGES.home.description,
    inLanguage: SITE.language,
    publisher: { '@id': ORG_ID },
  }
}

export function softwareSchema(): JsonLdNode {
  return {
    '@type': 'SoftwareApplication',
    '@id': SOFTWARE_ID,
    name: SITE.name,
    url: absoluteUrl('/'),
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'GST billing, accounting and HRMS software',
    operatingSystem: 'Web',
    browserRequirements: 'Runs in any modern browser on desktop or mobile',
    inLanguage: SITE.language,
    description: PAGES.home.description,
    image: `${SITE.url}${SITE.ogImage.url}`,
    publisher: { '@id': ORG_ID },
    provider: { '@id': ORG_ID },
    featureList: FEATURES,
    // No aggregateRating/review on purpose: add them only from real, verifiable
    // customer reviews — fabricated ratings violate Google's guidelines.
    offers: PLANS.map(plan => ({
      '@type': 'Offer',
      name: `${SITE.name} ${plan.name}`,
      url: absoluteUrl('/pricing'),
      category: 'Subscription',
      price: String(plan.annual),
      priceCurrency: 'INR',
      description: `${plan.users}. ₹${inr(plan.annual)}/month billed annually, or ₹${inr(plan.monthly)}/month billed monthly.`,
      priceSpecification: [
        { '@type': 'UnitPriceSpecification', price: plan.annual,  priceCurrency: 'INR', unitCode: 'MON', description: 'Per month, billed annually' },
        { '@type': 'UnitPriceSpecification', price: plan.monthly, priceCurrency: 'INR', unitCode: 'MON', description: 'Per month, billed monthly' },
      ],
    })),
  }
}

/** FAQPage for a page whose FAQ is visible on that same page (Google requires this). */
export function faqSchemaFor(path: string, items: ReadonlyArray<{ q: string; a: string }>): JsonLdNode {
  return {
    '@type': 'FAQPage',
    '@id': `${absoluteUrl(path)}#faq`,
    mainEntity: items.map(f => ({
      '@type': 'Question', name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
}

/** Only for the homepage, where this FAQ is visible. */
export function faqSchema(): JsonLdNode {
  return faqSchemaFor('/', HOME_FAQ)
}

/** The free GST calculator, described as a free web application. */
export function gstCalculatorSchema(): JsonLdNode {
  const p = PAGES.gstCalculator
  return {
    '@type': 'WebApplication',
    '@id': `${absoluteUrl(p.path)}#app`,
    name: 'Finvosmart GST Calculator',
    url: absoluteUrl(p.path),
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    browserRequirements: 'Runs in any modern browser',
    inLanguage: SITE.language,
    description: p.description,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    publisher: { '@id': ORG_ID },
  }
}

export function msmeCalculatorSchema(): JsonLdNode {
  const p = PAGES.msmeCalculator
  return {
    '@type': 'WebApplication',
    '@id': `${absoluteUrl(p.path)}#app`,
    name: 'Finvosmart MSME Payment Calculator',
    url: absoluteUrl(p.path),
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    browserRequirements: 'Runs in any modern browser',
    inLanguage: SITE.language,
    description: p.description,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    publisher: { '@id': ORG_ID },
  }
}

/** Home › (hub ›) page — the trail a visitor would follow, also shown on the page where there is a hub. */
export function breadcrumbTrail(key: PageKey): PageKey[] {
  const trail: PageKey[] = [key]
  for (let p = PAGES[key].parent; p && trail.length < 4; p = PAGES[p].parent) trail.unshift(p)
  return key === 'home' ? ['home'] : ['home', ...trail]
}

export function breadcrumbSchema(key: PageKey): JsonLdNode {
  const p = PAGES[key]
  return {
    '@type': 'BreadcrumbList',
    '@id': `${absoluteUrl(p.path)}#breadcrumb`,
    itemListElement: breadcrumbTrail(key).map((k, i) => ({
      '@type': 'ListItem', position: i + 1, name: PAGES[k].label, item: absoluteUrl(PAGES[k].path),
    })),
  }
}

/** Pages that are a home page in their own right (no breadcrumb above them). */
const TOP_PAGES: ReadonlySet<PageKey> = new Set<PageKey>(['home', 'hindiHome'])

const PAGE_TYPES: Partial<Record<PageKey, string>> = {
  about: 'AboutPage', contact: 'ContactPage', freeTools: 'CollectionPage',
}

/**
 * The page itself, tied to the site, the publisher and its breadcrumb. Telling search engines
 * plainly which pages make up the site, and how they sit together, is what helps them pick
 * the main pages to list under the site's own search result (sitelinks).
 */
export function webPageSchema(key: PageKey): JsonLdNode {
  const p = PAGES[key]
  const url = absoluteUrl(p.path)
  return {
    '@type': PAGE_TYPES[key] ?? 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: fullTitle(key),
    description: p.description,
    inLanguage: p.lang ?? SITE.language,
    isPartOf: { '@id': WEBSITE_ID },
    ...(TOP_PAGES.has(key)
      ? { about: { '@id': ORG_ID }, mainEntity: { '@id': SOFTWARE_ID } }
      : { breadcrumb: { '@id': `${url}#breadcrumb` } }),
    primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE.url}${p.ogImage ?? SITE.ogImage.url}` },
    dateModified: CONTENT_UPDATED[key],
  }
}

/** Everything a page says about itself: the page node, its breadcrumb, plus any extra nodes. */
export function pageSchema(key: PageKey, ...extra: JsonLdNode[]): JsonLdNode[] {
  return [webPageSchema(key), ...(TOP_PAGES.has(key) ? [] : [breadcrumbSchema(key)]), ...extra]
}

/** Serialise a graph. `<` is escaped so no value can ever close the <script> tag. */
export function jsonLdGraph(nodes: JsonLdNode[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c')
}

export function gstinCheckerSchema(): JsonLdNode {
  const p = PAGES.gstinChecker
  return {
    '@type': 'WebApplication',
    '@id': `${absoluteUrl(p.path)}#app`,
    name: 'Finvosmart GSTIN Checker',
    url: absoluteUrl(p.path),
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    browserRequirements: 'Runs in any modern browser',
    inLanguage: SITE.language,
    description: p.description,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    publisher: { '@id': ORG_ID },
  }
}

/** The downloadable invoice templates, so search and AI engines can identify the files. */
export function gstInvoiceTemplateSchema(): JsonLdNode[] {
  const p = PAGES.gstInvoiceFormat
  const file = (format: string, ext: string, mime: string): JsonLdNode => ({
    '@type': 'DigitalDocument',
    '@id': `${absoluteUrl(p.path)}#${ext}`,
    name: `GST invoice format (${format})`,
    url: absoluteUrl(`/downloads/gst-invoice-format.${ext}`),
    encodingFormat: mime,
    inLanguage: SITE.language,
    isAccessibleForFree: true,
    dateModified: CONTENT_UPDATED.gstInvoiceFormat,
    publisher: { '@id': ORG_ID },
  })
  return [
    file('Excel', 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
    file('PDF', 'pdf', 'application/pdf'),
  ]
}

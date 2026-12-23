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
import { api } from './client'
import type { PlanStatus } from './billing'
import type { ApiResponse } from '@/types'

/** The platform console's API (platform/controller/PlatformController): for Finvosmart's own administrators only. */

export type CompanyAccess = 'FULL' | 'TRIAL' | 'READ_ONLY'
export type CompanyFilter = 'TRIAL' | 'ENDING' | 'READ_ONLY' | 'PAID' | 'LEGACY' | 'SUSPENDED'

export interface CompanyRow {
  id: string; name: string; legalName?: string; companyCode?: string; gstin?: string; city?: string; state?: string
  email?: string; phone?: string; createdAt?: string
  /** how the company is set up: TRIAL, PAID or LEGACY (full access) */
  status: string
  /** what it may do now */
  access: CompanyAccess
  plan?: string; billingCycle?: string; trialEndsAt?: string; trialDaysLeft?: number; paidUntil?: string
  active: boolean; suspendedAt?: string
  users: number; invoices: number; lastSignIn?: string
  /** the company that runs Finvosmart */
  platform: boolean
  /** the plan's name as the console keeps it (absent from an older server) */
  planName?: string | null
}

export interface CompanyPage { items: CompanyRow[]; total: number; page: number; size: number; filter?: string; search?: string }

export interface PlatformCounts {
  companies: number; onTrial: number; trialEndingSoon: number; readOnly: number; paid: number; fullAccess: number; suspended: number
  newLast7Days: number; newLast30Days: number; activeUsers: number; paymentsLast30Days: number; paidLast30DaysPaise: number
}

export interface PlatformSetup {
  emailReady: boolean; emailServer?: string; emailFrom?: string
  paymentsReady: boolean; paymentsMode?: 'LIVE' | 'TEST'; webhookReady: boolean
  googleReady: boolean; whatsappReady: boolean; signupsOpen: boolean; noticeShown: boolean; encryptionReady: boolean
  /** Where the key sealing the secrets comes from: APP_ENCRYPTION_KEY, a key the server made and keeps in a file, or none. */
  encryptionSource?: 'ENVIRONMENT' | 'KEPT_FILE' | 'NONE'
  /** The file of the key the server keeps (KEPT_FILE only). */
  encryptionKeyFile?: string | null
  /** What is wrong with the key's set-up (null: nothing). */
  encryptionProblem?: string | null
  /** The address the links in emails open (tidied), where it comes from, what was set, and what was changed or is wrong (null: nothing). */
  siteAddress?: string; siteAddressSource?: 'SAVED' | 'ENVIRONMENT' | 'DEFAULT'; siteAddressSet?: string | null; siteAddressNote?: string | null
}

/** A login of the platform company. console: it can open the console; you: the person signed in. */
export interface ConsoleLogin { id: string; fullName?: string; email: string; active: boolean; lastSignIn?: string; console: boolean; you: boolean }
/** The platform company and its logins: who can open the console, and who could be given access. */
export interface ConsoleAdmins { companyId?: string; companyName?: string; companyFound: boolean; admins: ConsoleLogin[]; others: ConsoleLogin[] }

export interface LoginCounts { all: number; locked: number; switchedOff: number; neverSignedIn: number }
/** callsWaiting, importsWaiting: of those waiting, the setup calls and data imports asked for in the app (absent from an older server) */
export interface LeadCounts { waiting: number; last7Days: number; all: number; callsWaiting?: number; importsWaiting?: number }
export interface PaymentTotals {
  paidCount: number; paidPaise: number; monthCount: number; monthPaise: number; last30Count: number; last30Paise: number; failedLast30: number
}

export interface PlatformOverview {
  counts: PlatformCounts; recent: CompanyRow[]; setup: PlatformSetup; version: string
  /** the logins that can open the console */
  consoleAdmins: ConsoleLogin[]
  logins: LoginCounts; enquiries: LeadCounts; payments: PaymentTotals
}

export type LoginFilter = 'LOCKED' | 'OFF' | 'NEVER' | 'ADMINS'
/** A login of some company — never its password or codes. console: it can open the platform console. */
export interface LoginRow {
  id: string; fullName?: string; email: string; phone?: string; roles: string[]; active: boolean; locked: boolean; lockedUntil?: string
  failedAttempts: number; twoStep: boolean; google: boolean; lastSignIn?: string; createdAt?: string
  companyId: string; companyName: string; companyCode?: string; companyActive: boolean; console: boolean
  /** the company's plan: how it is set up (TRIAL, PAID, LEGACY), the plan's name, what it may do now, and when its trial or
   *  paid period ends (absent from an older server) */
  planStatus?: string | null; planName?: string | null; access?: CompanyAccess | null; planEnds?: string | null
}
export interface LoginPage { items: LoginRow[]; total: number; page: number; size: number; filter?: string; search?: string; counts: LoginCounts }

export type PaymentFilter = 'PAID' | 'FAILED' | 'CREATED'
export interface PaymentRow {
  id: string; companyId: string; companyName: string; companyCode?: string; plan: string; billingCycle: string
  basePaise: number; gstPaise: number; amountPaise: number; status: string; orderId?: string; paymentId?: string
  periodStart?: string; periodEnd?: string; createdAt?: string; paidAt?: string; failureReason?: string
  /** the price before a discount code, what it took off and the code; the users paid for on a per-user plan; PLAN, or USERS
   *  (more users during a period) — absent from an older server */
  listPaise?: number; discountPaise?: number; discountCode?: string | null; seats?: number | null; purpose?: 'PLAN' | 'USERS'
}
export interface PaymentPage { items: PaymentRow[]; total: number; page: number; size: number; filter?: string; search?: string; totals: PaymentTotals }

export type LeadFilter = 'NEW' | 'HANDLED'
/** A website enquiry on the console's board: its column, and the campaign the visitor came from. */
export interface EnquiryCard {
  id: string; name: string; email?: string | null; phone?: string | null; company?: string | null; companySize?: string | null; plan?: string | null
  message?: string | null; kind: 'DEMO' | 'CALLBACK'; preferredDay?: string | null; preferredTime?: string | null; language?: string | null
  receivedAt?: string | null; stage: string; lostReason?: string | null; note?: string | null; channel?: string | null; source?: string | null
  medium?: string | null; campaign?: string | null; callAt?: string | null
}
export interface EnquiryBoard { cards: EnquiryCard[]; stages: string[]; labels: Record<string, string> }
/** DEMO: the website's contact form; CALL: a free setup call booked in the app; IMPORT: the team asked to import a company's data. */
export type LeadKind = 'DEMO' | 'CALL' | 'IMPORT' | 'CALLBACK'
/** An enquiry: from the website's contact form, or a setup call or data import a company asked for in the app. */
export interface LeadRow {
  id: string; name: string; email: string; phone?: string; company: string; companySize?: string; plan?: string; message?: string
  sourcePage?: string; receivedAt?: string; handledAt?: string; handledBy?: string; handledNote?: string
  /** absent from an older server: DEMO */
  kind?: LeadKind; companyId?: string | null; preferredDay?: string | null; preferredTime?: string | null; language?: string | null
  /** a call: when, in which language ("Thu 10 Dec, morning (10 am – 1 pm), in Hindi") */
  callAt?: string | null
}
export interface LeadPage { items: LeadRow[]; total: number; page: number; size: number; filter?: string; search?: string; counts: LeadCounts; kind?: string | null }

export type ActivityKind = 'SUPPORT' | 'SETTINGS' | 'ADMINS' | 'LEADS' | 'PLANS'
/** One thing support or the console did. what: in words; details: the audit entry's JSON. */
export interface ActivityRow { action: string; what: string; details?: string; at?: string; byName?: string; byEmail?: string; companyId?: string; companyName?: string }
export interface ActivityPage { items: ActivityRow[]; total: number; page: number; size: number; kind?: string }

export interface CompanyProfile {
  id: string; name: string; legalName?: string; companyCode?: string; gstin?: string; pan?: string; cin?: string
  email?: string; phone?: string; website?: string; address?: string; city?: string; state?: string; pincode?: string
  businessSectors?: string; createdAt?: string
  active: boolean; suspendedAt?: string; suspendedReason?: string; platform: boolean
}

export interface CompanyUser {
  id: string; fullName?: string; email?: string; phone?: string; roles: string[]
  active: boolean; locked: boolean; lockedUntil?: string; failedAttempts: number
  twoStep: boolean; hasPassword: boolean; google: boolean; lastSignIn?: string; createdAt?: string
  /** it can open the platform console (a Super Admin of the platform company) */
  console: boolean
}

export interface PlanPayment {
  id: string; plan: string; billingCycle: string; basePaise: number; gstPaise: number; amountPaise: number; status: string
  orderId?: string; paymentId?: string; periodStart?: string; periodEnd?: string; createdAt?: string; paidAt?: string; failureReason?: string
  listPaise?: number; discountPaise?: number; discountCode?: string | null; seats?: number | null; purpose?: 'PLAN' | 'USERS'
}

export interface PlanEvent { event: string; details?: string; actorName?: string; at?: string }
export interface SupportEntry { action: string; details?: string; byName?: string; at?: string }
export interface CompanyUsage { invoices: number; customers: number; suppliers: number; employees: number; lastInvoiceAt?: string }

export interface CompanyDetail {
  profile: CompanyProfile
  plan: PlanStatus
  payments: PlanPayment[]
  history: PlanEvent[]
  users: CompanyUser[]
  usage: CompanyUsage
  support: SupportEntry[]
}

export interface CompanyDetailsForm {
  name: string; legalName: string; email: string; phone: string; website: string
  address: string; city: string; state: string; pincode: string
}

export type SettingKind = 'TEXT' | 'LONG_TEXT' | 'EMAIL' | 'PHONE' | 'HOST' | 'PORT' | 'CHOICE' | 'SECRET' | 'SWITCH' | 'DATE'
export type SettingSource = 'SAVED' | 'ENVIRONMENT' | 'DEFAULT' | 'NOT_SET'

/** A setting as the console shows it — a secret only ever as "••••1234" or "••••••••". */
export interface PlatformSetting {
  key: string; label: string; kind: SettingKind; max: number; choices: string[]; hint?: string
  secret: boolean
  /** shown on the website and in emails (contact details, sign-ups, the notice) */
  shownOnWebsite: boolean
  /** what is saved here (masked for a secret) */
  saved?: string; savedHere: boolean
  /** a secret saved with another APP_ENCRYPTION_KEY: the environment's value applies until it is entered again */
  unreadable: boolean
  /** the server environment's value (masked for a secret), and the variable it comes from */
  environment?: string; envVar?: string
  defaultValue?: string
  /** the value in force (masked for a secret), and where it comes from */
  value?: string; source: SettingSource
  updatedAt?: string; updatedBy?: string
}

export interface PlatformGroup { id: string; label: string; description: string; settings: PlatformSetting[] }
export interface PlatformSettingsView { groups: PlatformGroup[]; setup: PlatformSetup; webhookUrl: string; baseUrl: string }

/** The answer's data — every call here answers with it (an error answer throws first). */
function need<T>(r: { data: ApiResponse<T> }): T {
  if (r.data.data === undefined || r.data.data === null) throw new Error(r.data.message || 'The server sent no answer.')
  return r.data.data
}

export interface ActionResult { result: string }

/** How a plan is priced: one price for the company, or a price for each user (the users paid for are its limit). */
export type CataloguePricing = 'COMPANY' | 'USER'

/**
 * A plan on offer, as the console keeps it (GET /platform/plans): prices in paise before GST (for the company, or each
 * user), users and branches (null: no limit), the features it includes, sold online (selfServe), on the pricing page,
 * still offered (active), its place; builtIn: one of the three Finvosmart starts with (never removed); the companies
 * on it — paid and running now, and all set up on it.
 */
export interface CataloguePlan {
  code: string; name: string; description?: string | null; pricing: CataloguePricing
  monthlyPaise: number; annualMonthlyPaise: number; maxUsers: number | null; maxBranches: number | null; features: string[]
  selfServe: boolean; onPricingPage: boolean; active: boolean; sortOrder: number; builtIn: boolean
  companiesRunning: number; companiesOnIt: number
}
export type CataloguePlanForm = Omit<CataloguePlan, 'builtIn' | 'companiesRunning' | 'companiesOnIt'>
/** The plans, the features a plan may include (code → what the customer reads) and the GST rate. */
export interface PlansView { plans: CataloguePlan[]; features: Record<string, string>; gstPercent: number }

export type DiscountKind = 'PERCENT' | 'AMOUNT'
/**
 * A discount code or coupon (GET /platform/discount-codes): PERCENT (value 1–100) or AMOUNT (value in paise) off a plan's
 * price before GST; for some plans and billing (none: any); for one company (a coupon) or any; its first and last days;
 * the uses in all (null: no limit); once per company; for a company's first plan only; switched on or off — and how often
 * it was used, and what it took off in all.
 */
export interface DiscountCode {
  id: string; code: string; description?: string | null; kind: DiscountKind; value: number; label: string
  plans: string[]; cycles: string[]; companyId?: string | null; companyName?: string | null; companyCode?: string | null
  validFrom?: string | null; validUntil?: string | null; maxUses?: number | null
  oncePerCompany: boolean; firstPlanOnly: boolean; active: boolean; createdAt?: string; createdBy?: string | null
  timesUsed: number; discountGivenPaise: number
}
export interface DiscountCodeForm {
  code: string; description?: string | null; kind: DiscountKind; value: number; plans: string[]; cycles: string[]; companyCode?: string | null
  validFrom?: string | null; validUntil?: string | null; maxUses?: number | null; oncePerCompany: boolean; firstPlanOnly: boolean; active: boolean
}
/** Where a code was used. paidPaise: what the company paid with it (0 when it took the whole price off). */
export interface DiscountUse {
  at?: string; companyId: string; companyName: string; companyCode?: string | null; plan?: string | null; billingCycle?: string | null
  listPaise: number; discountPaise: number; paidPaise?: number | null; paymentId?: string | null
}

/** What support sets a company up as (POST /platform/companies/{id}/plan). */
export interface SetPlanRequest {
  /** PAID — a plan until a last day, FULL — full access with no end, TRIAL — a free trial of days (a running one gets more), END — ended now */
  mode: 'PAID' | 'FULL' | 'TRIAL' | 'END'
  plan?: string; billingCycle?: string; paidUntil?: string; note: string
  /** the users paid for, on a plan priced for each user */
  seats?: number | null
  /** given at no charge (recorded as such) */
  complimentary?: boolean
  days?: number
}

/**
 * Why the console is open or closed to the Super Admin asking, as the backend sees it (ConsoleAccessController):
 * configured is PLATFORM_COMPANY_ID as the backend got it (configuredSet: it is set in its environment; otherwise
 * the default applies), platformCompanyId the company it names (null: not an id).
 */
/**
 * Why the console is open or closed to this Super Admin, as the backend sees it. configured: the value it uses, as
 * written; from: where that comes from, in words; overridden: set as app.platform.company-id somewhere that wins over
 * PLATFORM_COMPANY_ID (an application.yml next to the jar, the java command); environment: PLATFORM_COMPANY_ID in the
 * backend's environment.
 */
export interface ConsoleAccess {
  release: string; configured: string | null; configuredSet: boolean; from: string; overridden: boolean; environment: string | null
  /** the id the value names (null: not an id); fallback: why the seeded company runs the console in its place */
  namedCompanyId?: string | null; fallback?: 'NOT_AN_ID' | 'NO_COMPANY' | null
  /** the company that runs the console (null: none can) */
  platformCompanyId: string | null; companyFound: boolean
  companyName: string | null; companyCode: string | null; yourCompanyId: string | null; yourCompanyName: string | null
  yourCompanyIsPlatform: boolean; allowed: boolean; consoleAdmins: string[]
}

/** What brought the sign-ups and demo requests (GET /platform/acquisition): by the first visit's channel, by the latest campaign. */
export interface AcquisitionChannel { channel: string; label: string; signups: number; demos: number }
export interface AcquisitionCampaign { source: string; medium: string; campaign: string; signups: number; demos: number }
export interface Acquisition { days: number; signups: number; demos: number; channels: AcquisitionChannel[]; campaigns: AcquisitionCampaign[]; adSignups: number }

export const platformApi = {
  /** for any Super Admin — the console's closed screen asks it (404 from a backend older than 13 November 2026) */
  consoleAccess: async () => need(await api.get<ApiResponse<ConsoleAccess>>('/console-access')),
  overview: async () => need(await api.get<ApiResponse<PlatformOverview>>('/platform/overview')),
  acquisition: async (days: number) => need(await api.get<ApiResponse<Acquisition>>('/platform/acquisition', { params: { days } })),
  /** the sign-ups from Google ads, as Google Ads' offline conversion import file (name: the conversion action's name there) */
  googleAdsFile: async (days: number, name: string): Promise<Blob> =>
    (await api.get('/platform/acquisition/google-ads', { params: { days, name }, responseType: 'blob' })).data as Blob,
  companies: async (q: string, filter: string, page: number) =>
    need(await api.get<ApiResponse<CompanyPage>>('/platform/companies', { params: { q: q || undefined, filter: filter || undefined, page } })),
  company: async (id: string) => need(await api.get<ApiResponse<CompanyDetail>>(`/platform/companies/${id}`)),
  saveDetails: async (id: string, body: CompanyDetailsForm) =>
    need(await api.put<ApiResponse<CompanyDetail>>(`/platform/companies/${id}/details`, body)),
  suspend: async (id: string, reason: string) => need(await api.post<ApiResponse<CompanyDetail>>(`/platform/companies/${id}/suspend`, { reason })),
  reactivate: async (id: string, note: string) => need(await api.post<ApiResponse<CompanyDetail>>(`/platform/companies/${id}/reactivate`, { note })),
  extendTrial: async (id: string, days: number, note: string) =>
    need(await api.post<ApiResponse<CompanyDetail>>(`/platform/companies/${id}/extend-trial`, { days, note })),
  setPlan: async (id: string, body: SetPlanRequest) =>
    need(await api.post<ApiResponse<CompanyDetail>>(`/platform/companies/${id}/plan`, body)),
  /** the plans on offer (a server older than 26 November 2026 answers 404) */
  plans: async () => need(await api.get<ApiResponse<PlansView>>('/platform/plans')),
  addPlan: async (form: CataloguePlanForm) => need(await api.post<ApiResponse<PlansView>>('/platform/plans', form)),
  changePlan: async (code: string, form: CataloguePlanForm) =>
    need(await api.put<ApiResponse<PlansView>>(`/platform/plans/${encodeURIComponent(code)}`, form)),
  removePlan: async (code: string) => need(await api.delete<ApiResponse<PlansView>>(`/platform/plans/${encodeURIComponent(code)}`)),
  discountCodes: async () => (await api.get<ApiResponse<DiscountCode[]>>('/platform/discount-codes')).data.data ?? [],
  addDiscountCode: async (form: DiscountCodeForm) => need(await api.post<ApiResponse<DiscountCode>>('/platform/discount-codes', form)),
  changeDiscountCode: async (id: string, form: DiscountCodeForm) =>
    need(await api.put<ApiResponse<DiscountCode>>(`/platform/discount-codes/${id}`, form)),
  removeDiscountCode: async (id: string) => need(await api.delete<ApiResponse<ActionResult>>(`/platform/discount-codes/${id}`)).result,
  discountCodeUses: async (id: string) => (await api.get<ApiResponse<DiscountUse[]>>(`/platform/discount-codes/${id}/uses`)).data.data ?? [],
  resetLink: async (id: string, userId: string) =>
    need(await api.post<ApiResponse<ActionResult>>(`/platform/companies/${id}/users/${userId}/reset-link`)).result,
  unlock: async (id: string, userId: string) => need(await api.post<ApiResponse<CompanyDetail>>(`/platform/companies/${id}/users/${userId}/unlock`)),
  switchOff: async (id: string, userId: string, note: string) =>
    need(await api.post<ApiResponse<CompanyDetail>>(`/platform/companies/${id}/users/${userId}/switch-off`, { note })),
  switchOn: async (id: string, userId: string, note: string) =>
    need(await api.post<ApiResponse<CompanyDetail>>(`/platform/companies/${id}/users/${userId}/switch-on`, { note })),
  logins: async (q: string, filter: string, page: number) =>
    need(await api.get<ApiResponse<LoginPage>>('/platform/users', { params: { q: q || undefined, filter: filter || undefined, page } })),
  payments: async (q: string, filter: string, page: number) =>
    need(await api.get<ApiResponse<PaymentPage>>('/platform/payments', { params: { q: q || undefined, filter: filter || undefined, page } })),
  leads: async (q: string, filter: string, page: number, kind = '') =>
    need(await api.get<ApiResponse<LeadPage>>('/platform/leads', { params: { q: q || undefined, filter: filter || undefined, kind: kind || undefined, page } })),
  leadHandled: async (id: string, note: string) => need(await api.post<ApiResponse<ActionResult>>(`/platform/leads/${id}/handled`, { note })).result,
  leadReopen: async (id: string) => need(await api.post<ApiResponse<ActionResult>>(`/platform/leads/${id}/reopen`)).result,
  /** The website's demos and call-backs as a board. */
  leadBoard: async () => need(await api.get<ApiResponse<EnquiryBoard>>('/platform/leads/board')),
  leadMove: async (id: string, stage: string, afterId: string | null, lostReason?: string) =>
    need(await api.post<ApiResponse<ActionResult>>(`/platform/leads/${id}/move`, { stage, afterId, lostReason })).result,
  activity: async (kind: string, page: number) =>
    need(await api.get<ApiResponse<ActivityPage>>('/platform/activity', { params: { kind: kind || undefined, page } })),
  admins: async () => need(await api.get<ApiResponse<ConsoleAdmins>>('/platform/admins')),
  addAdmin: async (userId: string) => need(await api.post<ApiResponse<ConsoleAdmins>>('/platform/admins', { userId })),
  removeAdmin: async (userId: string) => need(await api.post<ApiResponse<ConsoleAdmins>>(`/platform/admins/${userId}/remove`)),
  settings: async () => need(await api.get<ApiResponse<PlatformSettingsView>>('/platform/settings')),
  saveSettings: async (values: Record<string, string>, clear: string[]) =>
    need(await api.put<ApiResponse<PlatformSettingsView>>('/platform/settings', { values, clear })),
  testEmail: async (to: string, values: Record<string, string>) =>
    need(await api.post<ApiResponse<ActionResult>>('/platform/settings/test-email', { to, values })).result,
  testRazorpay: async (values: Record<string, string>) =>
    need(await api.post<ApiResponse<ActionResult>>('/platform/settings/test-razorpay', { values })).result,
  testAddress: async (values: Record<string, string>) =>
    need(await api.post<ApiResponse<ActionResult>>('/platform/settings/test-address', { values })).result,
  testWhatsApp: async (values: Record<string, string>) =>
    need(await api.post<ApiResponse<ActionResult>>('/platform/settings/test-whatsapp', { values })).result,
  testAssistant: async (values: Record<string, string>) =>
    need(await api.post<ApiResponse<ActionResult>>('/platform/settings/test-assistant', { values })).result,
  assistantUsage: async () => need(await api.get<ApiResponse<AssistantUsage>>('/platform/assistant/usage')),
}

/** One day of the AI assistant's use: questions on the website and in the app (and how many companies asked), tokens. */
export interface AssistantDay {
  day: string; website: number; app: number; companies: number
  inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; toolCalls: number; failed: number
  /** answers rated helpful, and not (the thumbs under an answer) */
  helpful: number; unhelpful: number
  /** questions answered in-house (on this server, nothing sent to Anthropic), and those with no in-house answer that Claude wasn't asked */
  inHouse: number; unanswered: number
}
/** The AI assistant over the last 30 days (newest day first), whether it answers now, and with which model. */
export interface AssistantUsage {
  available: { website: boolean; app: boolean }
  /** the AI model's provider (Anthropic, OpenAI, Google Gemini, an OpenAI-compatible service), its model, and the fallback */
  provider?: string
  model: string | null
  fallback?: string
  totals: { website: number; app: number; inputTokens: number; cachedTokens: number; outputTokens: number; failed: number; helpful: number; unhelpful: number
    inHouse: number; unanswered: number; estimatedCostUsd?: number }
  /** how it answers (the console's choice): IN_HOUSE, IN_HOUSE_FIRST or CLAUDE (the AI model for everything); and whether the model may be asked */
  answering: 'IN_HOUSE' | 'IN_HOUSE_FIRST' | 'CLAUDE'
  claude: boolean
  days: AssistantDay[]
  /** the Copilot's look-ups and changes, by agent and outcome (OK, DENIED_ROLE, DENIED_PLAN, CONFIRMED…) */
  copilot?: { agent: string; outcome: string; count: number }[]
}

/** What "access" means, in words. */
export function accessLabel(row: { access: CompanyAccess; status: string; active: boolean }): { text: string; tone: 'success' | 'info' | 'warning' | 'danger' | 'default' } {
  if (!row.active) return { text: 'Suspended', tone: 'danger' }
  if (row.access === 'TRIAL') return { text: 'On trial', tone: 'info' }
  if (row.access === 'READ_ONLY') return { text: 'Read-only', tone: 'warning' }
  return row.status === 'LEGACY' ? { text: 'Full access', tone: 'default' } : { text: 'Paid', tone: 'success' }
}

export const FILTERS: { value: '' | CompanyFilter; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'TRIAL', label: 'On trial' },
  { value: 'ENDING', label: 'Trial ends in 3 days' },
  { value: 'READ_ONLY', label: 'Read-only' },
  { value: 'PAID', label: 'Paid' },
  { value: 'LEGACY', label: 'Full access' },
  { value: 'SUSPENDED', label: 'Suspended' },
]

/** The built-in plans' names — for rows from an older server, which send no plan name (the console's plans have their own). */
export const PLAN_NAMES: Record<string, string> = { ESSENTIALS: 'Essentials', STARTER: 'Starter', GROWTH: 'Growth', ENTERPRISE: 'Enterprise' }

/** "₹4,999" or "₹499.50" from paise (whole rupees without paise). */
export function rupees(paise: number): string {
  const r = paise / 100
  return '₹' + (paise % 100 === 0 ? r.toLocaleString('en-IN') : r.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
}

/** "Asia/Kolkata" dates for the console: "4 Nov 2026" and "4 Nov 2026, 7:02 pm". */
export function day(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
}

export function moment(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })
}

/** The last day an end moment covers ("10 Nov 2026" for midnight starting 11 November, India time). */
export function lastDayOf(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '—' : day(new Date(d.getTime() - 1000).toISOString())
}

/** "{"days":5,"note":"…"}" → "days 5 · note …": an audit entry's details, readable. */
export function readableDetails(details?: string | null): string {
  if (!details) return ''
  try {
    const o = JSON.parse(details)
    if (o && typeof o === 'object') return Object.entries(o).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k} ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ')
  } catch { /* not JSON: as it is */ }
  return details
}

/** A role's code in words ("COMPANY_ADMIN" → "Company admin"). */
export function roleWords(role: string): string {
  const s = role.replace(/_/g, ' ').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

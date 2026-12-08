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

const BASE = 'https://finvosmart.com'
const CODE = /^[A-Z0-9_-]{2,40}$/

/**
 * The company code a link brings for signing in, in capitals — '' when there is none or it can't be a code: from
 * ?company=NVGROW001 on the sign-in page itself, or on the page it goes back to afterwards (?next=/settings/subscription
 * %3Fcompany%3DNVGROW001 — where the plan emails' "Choose a plan" leads someone who isn't signed in on that device).
 */
export function companyFromLink(search: string): string {
  let q: URLSearchParams
  try { q = new URL(search.startsWith('?') ? search : `?${search}`, BASE).searchParams } catch { return '' }
  let code = q.get('company') ?? ''
  const next = q.get('next') ?? ''
  if (!code && next.startsWith('/') && !next.startsWith('//') && next.includes('?')) {
    try { code = new URL(next, BASE).searchParams.get('company') ?? '' } catch { code = '' }
  }
  code = code.trim().toUpperCase()
  return CODE.test(code) ? code : ''
}

/**
 * The company a page's link was for (?company=NVGROW001 — the plan emails' button), when it isn't the one signed in:
 * the page says so rather than showing another company's plan as if it were the one the email meant. '' otherwise.
 */
export function otherCompany(search: string, signedInCode: string | null | undefined): string {
  const asked = companyFromLink(search)
  const mine = (signedInCode ?? '').trim().toUpperCase()
  return asked && mine && asked !== mine ? asked : ''
}

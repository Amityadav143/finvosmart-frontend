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
 * Credit days in payment terms as people write them — the same reading as the server's (InvoiceRules.termsDays), so
 * the due date a form shows is the one saved: "30", "Net 30", "30 days", "within 15 days of receipt", "2 weeks",
 * "1 month" (30 days), "Immediate", "Due on receipt", "100% advance", "Cash on delivery" (0). With an early-payment
 * discount ("2/10 net 30") the number after "net" counts; a percentage is a share of the amount, never days
 * ("50% advance, balance in 30 days" is 30). Null when the terms don't say.
 */
export function termsDays(terms?: string | null): number | null {
  if (!terms || !terms.trim()) return null
  const t = terms.trim().toLowerCase().replace(/\d+(?:\.\d+)?\s*%/g, ' ')
  let m: RegExpMatchArray | null
  if ((m = t.match(/(\d{1,2})\s*months?\b/))) return Number(m[1]) * 30
  if ((m = t.match(/(\d{1,2})\s*weeks?\b/))) return Number(m[1]) * 7
  if ((m = t.match(/net\s*-?\s*(\d{1,3})/))) return Number(m[1])
  if ((m = t.match(/(\d{1,3})\s*(?:working\s+|business\s+|calendar\s+)?days?\b/))) return Number(m[1])
  if (/immediate|receipt|advance|delivery|\bcash\b|\bcod\b/.test(t)) return 0
  return (m = t.match(/(\d{1,3})/)) ? Number(m[1]) : null
}

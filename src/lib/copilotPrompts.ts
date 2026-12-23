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

import type { CopilotAgent } from '@/lib/assistant'

/**
 * Questions to start with on the Copilot page, by the look-up or change that answers them: only those the person's role
 * and the company's plan allow are offered (the server's list of agents says which). The look-ups are answered by
 * Finvosmart itself; the changes ("Create…") need the AI model, which prepares a card to confirm.
 */
export const PROMPTS: Record<string, string[]> = {
  business_overview: ['How is my business doing this month?', 'What needs my attention today?'],
  cash_forecast: ['Will cash run short in the next 13 weeks?'],
  list_invoices: ['Show me all unpaid invoices', 'Which invoices are overdue?'],
  list_bills: ['Which bills are due this week?'],
  sales_summary: ['How much did I sell this month?', 'Who were my top customers this year?'],
  receivables: ['Show all customers who owe me more than ₹50,000', 'Which customers are delaying payments?'],
  profit_and_loss: ['Prepare my monthly P&L', 'Compare this month’s expenses with last month'],
  gst_summary: ['Prepare my GSTR-1 summary', 'Show my estimated GST liability'],
  gst_calculate: ['Calculate GST on ₹75,000 at 18%'],
  attendance_today: ['Who is absent today?', 'Who has not marked attendance today?'],
  leave_requests: ['Who has applied for leave this week?', 'Leave waiting for my approval'],
  leads: ['Which customers need follow-up today?', 'Show leads not contacted for seven days'],
  sales_pipeline: ['Show my sales conversion rate'],
  low_stock: ['Which items are below minimum stock?'],
  pending_deliveries: ['Which vendors have pending deliveries?'],
  last_purchase_price: ['What did I last pay for cement?'],
  project_status: ['Show all overdue tasks', 'Which projects are delayed?'],
  item_stock: ['How much cement do I have in stock?'],
  next_number: ['What is my next invoice number?'],
  list_sales_documents: ['Which quotations are not invoiced yet?'],
  prepare_customer: ['Add a customer: Sharma Traders, Pune'],
  prepare_lead: ['Create a new lead for ABC Industries, follow up on Friday'],
  prepare_sales_document: ['Create a quotation for an existing customer'],
  prepare_invoice_from_document: ['Turn my latest quotation for a customer into an invoice'],
  prepare_purchase_order: ['Create a draft purchase order for low-stock items'],
  prepare_milestone: ['Add a milestone to a project, due on Friday'],
  prepare_leave: ['Apply for casual leave next Monday'],
  prepare_payment_reminders: ['Send payment reminders for all overdue invoices'],
  prepare_supplier: ['Add a supplier with their GSTIN'],
  // 22 December 2026: what looks unusual, changes to existing documents, automations, bills read from a file
  insights: ['Anything unusual this month?', 'Which customers are paying slower than before?', 'Cash in 30, 60 and 90 days'],
  prepare_document_edit: ['Change the due date of an invoice to the end of the month'],
  prepare_order_edit: ['Change the quantity on a purchase order'],
  prepare_automation: ['Every Monday at 10, remind customers overdue more than 7 days', 'Send me the briefing every morning at 9'],
  prepare_bill: ['Read the attached bill into a draft bill'],
}

/** An agent's questions for this person: from the tools they may use, at most `max`. */
export function agentPrompts(a: CopilotAgent, max = 4): string[] {
  const out: string[] = []
  for (const t of a.tools) {
    if (!t.allowed) continue
    for (const q of PROMPTS[t.name] ?? []) if (!out.includes(q) && out.length < max) out.push(q)
  }
  return out
}

/** Why an agent's look-ups aren't available to this person, if none is. */
export function agentBlocked(a: CopilotAgent): 'role' | 'plan' | 'data' | null {
  if (a.tools.some(t => t.allowed)) return null
  if (a.tools.some(t => t.why === 'data')) return 'data'
  if (a.tools.some(t => t.why === 'plan')) return 'plan'
  return 'role'
}

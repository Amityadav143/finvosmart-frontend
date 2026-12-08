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

/** Projects, milestones and timesheets, as the server sends them (ProjectDto, TimesheetDto). Amounts before GST unless said. */

export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED'
export type MilestoneStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE'
export type TimeStatus = 'SUBMITTED' | 'APPROVED' | 'REJECTED'
export type ProjectAction = 'EDIT' | 'DELETE' | 'MILESTONES' | 'LOG_TIME' | 'APPROVE_TIME' | 'INVOICE' | 'BILL' | 'LINK'

export interface ProjectFlag { code: 'OVERDUE' | 'OVER_BUDGET' | 'OVER_HOURS' | 'LATE_MILESTONES'; text: string }

export interface ProjectRow {
  id: string; projectCode: string; name: string; status: ProjectStatus; statusLabel: string
  customerId?: string | null; customerName?: string | null; projectManagerId?: string | null; managerName?: string | null
  startDate?: string | null; endDate?: string | null; contractValue?: number | null; estimatedHours?: number | null
  hoursLogged: number; milestonesDone: number; milestonesTotal: number; progress: number
  /** only for those who see the money */
  billed?: number | null; costs?: number | null; budgetAmount?: number | null
  flags: ProjectFlag[]
}

export interface ProjectSummary {
  total: number; planning: number; active: number; onHold: number; completed: number; cancelled: number; overdue: number
  openValue?: number | null; timeWaiting: number; values: boolean
}

export interface ProjectMoney {
  contractValue?: number | null; budget?: number | null; billed: number; invoiced: number; received: number; outstanding: number
  billCosts: number; labourCost?: number | null; costs: number; margin: number; marginPct?: number | null; billedPct?: number | null
  unbilled?: number | null; budgetUsedPct?: number | null
}

export interface ProjectHours {
  logged: number; approved: number; waiting: number; billableApproved: number; estimated?: number | null; billableValue?: number | null
}

export interface ProjectMilestone {
  id: string; title: string; description?: string | null; ownerId?: string | null; ownerName?: string | null; dueDate?: string | null
  amount?: number | null; status: MilestoneStatus; statusLabel: string; completedOn?: string | null; sortOrder: number; late: boolean
  billed?: number | null; hours: number
}

export interface ProjectMove { status: ProjectStatus; label: string }

export interface ProjectDetail {
  id: string; projectCode: string; name: string; description?: string | null; status: ProjectStatus; statusLabel: string
  customerId?: string | null; customerName?: string | null; projectManagerId?: string | null; managerName?: string | null
  contractId?: string | null; contractNumber?: string | null; contractTitle?: string | null
  startDate?: string | null; endDate?: string | null; completedOn?: string | null; estimatedHours?: number | null
  contractValue?: number | null; budgetAmount?: number | null; billingRate?: number | null; costRate?: number | null
  /** whether this person sees the money (money, budget and rates are null otherwise) */
  values: boolean
  money?: ProjectMoney | null; hours: ProjectHours; progress: number; milestones: ProjectMilestone[]; flags: ProjectFlag[]
  moves: ProjectMove[]; actions: ProjectAction[]; createdAt?: string | null; createdBy?: string | null
}

export interface ProjectInput {
  name: string; projectCode?: string | null; description?: string | null; customerId?: string | null; customerName?: string | null
  projectManagerId?: string | null; contractId?: string | null; startDate?: string | null; endDate?: string | null
  estimatedHours?: number | null; contractValue?: number | null; budgetAmount?: number | null; billingRate?: number | null
  costRate?: number | null; status?: 'PLANNING' | 'ACTIVE' | null
}

export interface MilestoneInput {
  title: string; description?: string | null; ownerId?: string | null; dueDate?: string | null; amount?: number | null
  status?: MilestoneStatus | null
}

/** An invoice, bill or purchase order that belongs to a project (or a contract). */
export interface ProjectDoc {
  id: string; kind: string; kindLabel: string; number: string; date?: string | null; party?: string | null; status: string
  taxable?: number | null; total?: number | null; paid?: number | null; outstanding?: number | null; milestoneTitle?: string | null
}

export interface ProjectDocs { invoices: ProjectDoc[]; bills: ProjectDoc[]; orders: ProjectDoc[]; invoicesShown: boolean; billsShown: boolean }

export interface ProjectChoice { id: string; name: string; sub?: string | null }

export interface MilestoneOption { id: string; title: string; status: MilestoneStatus; amount?: number | null }

export interface ProjectOption {
  id: string; projectCode: string; name: string; status: ProjectStatus; customerId?: string | null; customerName?: string | null
  milestones: MilestoneOption[]
}

// ── timesheets ────────────────────────────────────────────────────────────────

export interface TimesheetCell { date: string; entryId?: string | null; hours?: number | null; status?: TimeStatus | null; statusLabel?: string | null; decisionNote?: string | null }

export interface TimesheetRow {
  projectId: string; projectCode: string; projectName: string; projectOpen: boolean; milestoneId?: string | null; milestoneTitle?: string | null
  billable: boolean; note?: string | null; cells: TimesheetCell[]; total: number
}

export interface TimesheetWeek {
  start: string; end: string; days: string[]; rows: TimesheetRow[]; dayTotals: number[]; total: number
  waiting: number; approved: number; sentBack: number; today: string; approver: boolean
}

export interface TimesheetRowInput { projectId: string; milestoneId?: string | null; billable: boolean; note?: string | null; hours: (number | null)[] }

export interface TimesheetWeekInput { start: string; rows: TimesheetRowInput[] }

export interface TimeEntry {
  id: string; userId: string; person: string; projectId: string; projectCode: string; projectName: string; milestoneTitle?: string | null
  date: string; hours: number; billable: boolean; note?: string | null; status: TimeStatus; statusLabel: string
  decidedBy?: string | null; decidedAt?: string | null; decisionNote?: string | null; milestoneId?: string | null
}

export interface TimeDecision { ids: string[]; action: 'APPROVE' | 'REJECT' | 'REOPEN'; note?: string | null }

export interface TimeDecided { changed: number; skipped: number }

export interface TimePerson { userId: string; name: string; hours: number; approved: number; waiting: number }

export interface ProjectTime { totals: ProjectHours; people: TimePerson[]; entries: TimeEntry[]; everyone: boolean }

export interface BillableTime { from: string; to: string; hours: number; rate?: number | null; amount?: number | null; projectCode: string; projectName: string }

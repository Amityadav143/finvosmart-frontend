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

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { ClaimForm } from '@/components/expenses/ClaimForm'

export default function NewClaimPage() {
  return (
    <PermissionGate anyOf={['EXPENSE_SUBMIT', 'EXPENSE_ADMIN']} showDenied>
      <div className="space-y-4 max-w-5xl">
        <div>
          <Link href="/expense-claims" className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />Expense claims</Link>
          <h1 className="page-title">New expense claim</h1>
          <p className="page-subtitle">Each spend with its day and amount; the receipts once it is saved</p>
        </div>
        <ClaimForm />
      </div>
    </PermissionGate>
  )
}

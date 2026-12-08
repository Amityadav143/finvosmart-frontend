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
import { AssetForm } from '@/components/assets/AssetForm'

export default function NewAssetPage() {
  return (
    <PermissionGate anyOf={['FINANCE_CREATE', 'FINANCE_ADMIN']} showDenied>
      <div className="space-y-4 max-w-5xl">
        <div>
          <Link href="/assets" className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />Fixed assets</Link>
          <h1 className="page-title">Add an asset</h1>
          <p className="page-subtitle">What it is, what it cost and how it is depreciated</p>
        </div>
        <AssetForm />
      </div>
    </PermissionGate>
  )
}

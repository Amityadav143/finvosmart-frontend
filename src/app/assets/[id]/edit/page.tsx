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
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { PermissionGate } from '@/components/ui/PermissionGate'
import { LoadError } from '@/components/ui/LoadError'
import { AssetForm } from '@/components/assets/AssetForm'
import { assetsApi } from '@/lib/api/assets'

export default function EditAssetPage() {
  return <PermissionGate anyOf={['FINANCE_EDIT', 'FINANCE_ADMIN']} showDenied><Edit /></PermissionGate>
}

function Edit() {
  const { id } = useParams<{ id: string }>()
  const q = useQuery({ queryKey: ['asset', id], queryFn: () => assetsApi.get(id) })
  if (q.isError) return <LoadError error={q.error} what="this asset" onRetry={() => q.refetch()} />
  if (!q.data) return <div className="card text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</div>
  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <Link href={`/assets/${id}`} className="text-xs inline-flex items-center gap-1 mb-1" style={{ color: 'var(--text-muted)' }}><ArrowLeft className="w-3 h-3" aria-hidden />{q.data.name}</Link>
        <h1 className="page-title">Edit {q.data.code ?? 'asset'}</h1>
        <p className="page-subtitle">{q.data.financialsFixed ? 'Its details — its cost and depreciation are fixed now' : 'Everything, until depreciation is posted on it'}</p>
      </div>
      <AssetForm key={q.data.id} asset={q.data} />
    </div>
  )
}

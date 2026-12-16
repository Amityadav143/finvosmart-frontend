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

/** Credit and debit notes — a credit note settles an invoice (Use on an invoice) or is refunded (components/invoicing/SalesDocList). */
import { SalesDocList } from '@/components/invoicing/SalesDocList'

export default function Page() {
  return <SalesDocList listKey="notes" />
}

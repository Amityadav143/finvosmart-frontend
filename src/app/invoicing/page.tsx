'use client'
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

/** Invoices: the tax invoices (and those carried over from before) only — quotations, proformas, challans and notes have lists of their own (components/invoicing/SalesDocList). */
import { SalesDocList } from '@/components/invoicing/SalesDocList'

export default function Page() {
  return <SalesDocList listKey="invoices" />
}

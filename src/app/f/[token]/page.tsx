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

import type { Metadata } from 'next'
import { LeadFormView } from '@/components/leads/LeadFormView'

// A company's enquiry form on its own page — the link and QR code of a form lead source. Not indexed: it is the
// company's, shared by them.
export const metadata: Metadata = {
  title: { absolute: 'Enquiry form' },
  robots: { index: false, follow: false },
}

export default async function HostedLeadForm(props: { params: Promise<{ token: string }> }) {
  const { token } = await props.params
  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg-base)', color: 'var(--text-primary)', padding: '32px 16px' }}>
      <LeadFormView token={token} />
      <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 18 }}>Enquiry form by Finvosmart</p>
    </main>
  )
}

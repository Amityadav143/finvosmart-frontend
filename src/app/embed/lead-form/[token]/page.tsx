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
import { EmbedAutoHeight } from '@/components/marketing/EmbedAutoHeight'

// A company's enquiry form, framed in its own website (the embed code of a form lead source). Other sites may frame
// /embed/* (next.config.js and nginx make that exception). Not indexed.
export const metadata: Metadata = {
  title: { absolute: 'Enquiry form' },
  robots: { index: false, follow: false },
}

export default async function EmbeddedLeadForm(props: { params: Promise<{ token: string }>; searchParams: Promise<{ theme?: string }> }) {
  const { token } = await props.params
  const searchParams = await props.searchParams
  const theme = searchParams?.theme === 'dark' ? 'dark' : 'light'
  return (
    <div data-theme={theme} style={{ background: 'var(--bg-base)', color: 'var(--text-primary)', minHeight: '100vh', padding: '8px 0' }}>
      <div id="embed-content" style={{ display: 'flow-root' }}>
        <LeadFormView token={token} embedded />
      </div>
      <EmbedAutoHeight id={`lead-form-${token}`} contentId="embed-content" />
    </div>
  )
}

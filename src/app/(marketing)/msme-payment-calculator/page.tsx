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

import type { Metadata } from 'next'
import { JsonLd } from '@/components/seo/JsonLd'
import { MsmeCalculator } from '@/components/marketing/MsmeCalculator'
import { Breadcrumbs, CtaBand, Eyebrow, FaqList, RelatedLinks, UpdatedOn, h2Style, narrow, pStyle, wrap } from '@/components/marketing/SolutionPage'
import { ShareButtons } from '@/components/marketing/ShareButtons'
import { absoluteUrl, faqSchemaFor, msmeCalculatorSchema, pageMetadata, pageSchema, PAGES } from '@/lib/seo'
import { MSME_CALCULATOR as C } from '@/lib/solutions'

export const metadata: Metadata = pageMetadata('msmeCalculator')

/** The MSMED Act's pay-by date and late-payment interest, worked out in the browser (components/marketing/MsmeCalculator). */
export default function MsmePaymentCalculatorPage() {
  return (
    <div style={{ background: 'var(--bg-base)', paddingTop: '88px' }}>
      <JsonLd nodes={pageSchema('msmeCalculator', msmeCalculatorSchema(), faqSchemaFor(PAGES.msmeCalculator.path, C.faqs))} />

      <section style={{ padding: '64px 0 32px', textAlign: 'center' }}>
        <div style={wrap}>
          <Breadcrumbs page="msmeCalculator" />
          <Eyebrow>{C.eyebrow}</Eyebrow>
          <h1 style={{ fontFamily: "'Instrument Serif', serif", fontSize: 'clamp(32px,5vw,52px)', color: 'var(--text-primary)', lineHeight: 1.1, marginBottom: '16px', fontWeight: 400 }}>{C.h1}</h1>
          <p style={{ fontSize: '17px', color: 'var(--text-secondary)', maxWidth: '660px', margin: '0 auto', lineHeight: 1.7 }}>{C.lead}</p>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '14px' }}>Free · No sign-up · <UpdatedOn page="msmeCalculator" /></p>
        </div>
      </section>

      <MsmeCalculator />
      <ShareButtons url={absoluteUrl(PAGES.msmeCalculator.path)} text="Free MSME payment calculator: the 45-day due date and the interest for paying late —" />

      <section style={{ padding: '24px 0 16px' }}>
        <div style={narrow}>
          {C.sections.map((sec, i) => (
            <div key={sec.h2}>
              <h2 style={{ ...h2Style, marginTop: i === 0 ? 0 : '36px' }}>{sec.h2}</h2>
              {sec.paragraphs.map(t => <p key={t.slice(0, 40)} style={pStyle}>{t}</p>)}
            </div>
          ))}
        </div>
      </section>

      <FaqList items={C.faqs} />
      <RelatedLinks current="msmeCalculator" />
      <CtaBand title="Never miss an MSME payment date" text="Finvosmart works out the MSMED Act pay-by date on every bill from a micro or small supplier, and puts what is due — and late — on your dashboard."
        href="/purchase-management-software" label="See purchase management" />
    </div>
  )
}

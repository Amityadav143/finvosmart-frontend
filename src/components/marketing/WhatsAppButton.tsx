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

import { MessageCircle } from 'lucide-react'
import { usePlatformInfo, whatsappLink } from '@/lib/platformInfo'

/**
 * On every page of the website: a chat with the team on WhatsApp, in English or Hindi — the number and the hours the
 * platform console sets (nothing shown until one is set). Bottom left: the assistant's button is bottom right.
 */
export function WhatsAppButton() {
  const p = usePlatformInfo()
  const wa = whatsappLink(p.whatsapp)
  if (!wa) return null
  const href = `${wa}?text=${encodeURIComponent('Hello Finvosmart, I would like to know more.')}`
  const when = p.hours ? `We answer ${p.hours}, in English or Hindi` : 'We answer in working hours, in English or Hindi'
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="wa-launch" data-testid="whatsapp-launch"
       aria-label={`Chat with us on WhatsApp. ${when}.`} title={`${when}.`}>
      <MessageCircle size={20} aria-hidden /><span>WhatsApp us</span>
    </a>
  )
}

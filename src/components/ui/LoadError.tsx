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

import { apiError } from '@/lib/apiError'

/**
 * A list or page that couldn't be loaded — said as the server said it, with the request's reference to quote to support
 * (the server's log line carries the same one), and a way to try again. "Check your connection" only when the server
 * couldn't be reached at all: a page that blamed the connection for every failure hid what actually went wrong.
 */
export function LoadError({ error, what, onRetry }: { error: unknown; what: string; onRetry?: () => void }) {
  const e = error as any
  const text = apiError(e, 'Please try again.')
  const ref: string | undefined = e?.response?.data?.reference || e?.response?.headers?.['x-request-id']
  const shown = ref && !text.includes(ref) ? `${text} (Reference ${ref})` : text
  return (
    <div className="card text-sm" role="alert" data-testid="load-error" style={{ color: '#dc2626' }}>
      <span>{what} couldn’t be loaded. {shown}</span>
      {onRetry && (
        <button type="button" className="btn-ghost text-xs h-7 px-2 ml-2" onClick={onRetry}>Try again</button>
      )}
    </div>
  )
}

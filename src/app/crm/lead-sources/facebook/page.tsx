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

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { leadSourcesApi } from '@/lib/api/leadSources'
import { apiError } from '@/lib/apiError'

/**
 * Back from Facebook: the pages the person allowed are connected (each a lead source), or why not. Meta sends the
 * person here with a code and the state this server gave; the server checks both.
 */
export default function FacebookBack() {
  const [state, setState] = useState<{ ok?: string[]; skipped?: string[]; error?: string } | null>(null)
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    const p = new URLSearchParams(window.location.search)
    const code = p.get('code'), st = p.get('state'), denied = p.get('error_reason') || p.get('error')
    window.history.replaceState(null, '', window.location.pathname)
    if (denied || !code || !st) { setState({ error: denied ? 'Facebook was closed without allowing access — nothing was connected.' : 'Facebook sent nothing back — start again.' }); return }
    leadSourcesApi.facebookBack(code, st).then(r => setState({ ok: r.connected, skipped: r.skipped }), e => setState({ error: apiError(e, "Couldn't connect the pages") }))
  }, [])
  return (
    <div className="max-w-xl space-y-4" data-testid="facebook-back">
      <h1 className="page-title">Facebook pages</h1>
      {!state && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Connecting your pages…</p>}
      {state?.ok && (
        <div className="card space-y-2">
          <p className="font-semibold">{state.ok.length === 1 ? 'Connected' : `${state.ok.length} pages connected`}</p>
          <ul className="text-sm list-disc pl-5">{state.ok.map(p => <li key={p}>{p}</li>)}</ul>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Leads from these pages&apos; Facebook and Instagram lead ads now come into your pipeline by themselves.</p>
          {!!state.skipped?.length && <p className="text-sm" style={{ color: '#b45309' }}>Not connected: {state.skipped.join('; ')}.</p>}
        </div>
      )}
      {state?.error && <div className="card" role="alert"><p className="text-sm">{state.error}</p></div>}
      <Link href="/crm/lead-sources" className="btn-secondary h-9 inline-flex">Back to lead sources</Link>
    </div>
  )
}

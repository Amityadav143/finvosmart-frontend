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

import { useEffect, useState } from 'react'
import { useAuthStore } from '@/lib/store/slices/authStore'

/**
 * Who is signed in in this browser, once the saved profile has been read — null before that (and on the server, so a
 * public page renders the same for everyone first), and when no one is. For public pages that offer someone already
 * signed in something else: the pricing page's plans open the payment on the Subscription page, not the sign-up form.
 * The session itself is checked by the app page they go to (renewed there, or back to the sign-in page with the way back).
 */
export function useSignedInHere() {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)
  const user = useAuthStore(s => s.user)
  const [read, setRead] = useState(false)
  useEffect(() => {
    const unsub = useAuthStore.persist.onFinishHydration(() => setRead(true))
    setRead(useAuthStore.persist.hasHydrated())
    return unsub
  }, [])
  return read && isAuthenticated && user ? user : null
}

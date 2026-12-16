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

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { AuthResponse } from '@/types'

export interface UserInfo {
  fullName:         string
  email:            string
  userId:           string
  roles:            string[]
  permissions:      string[]
  companyId:        string
  companyName?:     string
  companyCode?:     string
  subscriptionPlan?: string
  /** may use the platform console (the server says so: SUPER_ADMIN of the company that runs Finvosmart) */
  platformAdmin?:   boolean
  /**
   * belongs to the company that runs Finvosmart (the server says so) — the menu says how to open the console;
   * left out when the backend doesn't say (one from before the 9 November 2026 update)
   */
  platformCompany?: boolean
  /** the backend said whether this login may open the console (one from before the console says nothing) */
  consoleSaid?:     boolean
}

interface AuthState {
  user:            UserInfo | null
  /** The access token: in this tab's memory only — never written to the browser's storage. */
  accessToken:     string | null
  /**
   * When the access token runs out, by this browser's clock (ms since 1970; null when it can't be told): its own
   * lifetime counted from when this browser got it, so a computer whose clock is wrong still judges it right.
   */
  expiresAt:       number | null
  /**
   * A session is believed to be open in this browser (its refresh token is in an HttpOnly cookie that scripts
   * can't read). Kept with the profile, so a reload knows to renew the session before showing the app.
   */
  isAuthenticated: boolean
  setAuth:  (auth: AuthResponse) => void
  /** The session another tab of this browser holds (lib/auth/session.ts): its profile and access token, as it is. */
  setShared: (user: UserInfo, accessToken: string, expiresAt: number | null) => void
  setAccessToken: (token: string | null) => void
  logout:   () => void
}

/**
 * When an access token runs out, by this browser's clock: the token's own lifetime (its exp less its iat), counted
 * from now — or the answer's expiresIn — or null when neither can be read (it is then judged by the server alone).
 */
export function expiryOf(token: string | null | undefined, expiresIn?: unknown, now: number = Date.now()): number | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length === 3) {
    try {
      const b = parts[1].replace(/-/g, '+').replace(/_/g, '/')
      const claims = JSON.parse(atob(b + '='.repeat((4 - (b.length % 4)) % 4)))
      if (typeof claims?.exp === 'number' && typeof claims?.iat === 'number' && claims.exp > claims.iat)
        return now + (claims.exp - claims.iat) * 1000
    } catch { /* not a token this can read */ }
  }
  return typeof expiresIn === 'number' && expiresIn > 0 ? now + expiresIn * 1000 : null
}

/**
 * A refresh token saved by a version from before the cookie (it kept both tokens in localStorage): taken once
 * by the API client, which moves the session into the cookie and forgets it (lib/api/client.ts).
 */
let legacyRefreshToken: string | null = null
export const takeLegacyRefreshToken = () => { const t = legacyRefreshToken; legacyRefreshToken = null; return t }
/** Puts it back when the server couldn't be reached (kept in memory only, never written to storage again). */
export const restoreLegacyRefreshToken = (t: string) => { if (!legacyRefreshToken) legacyRefreshToken = t }

/**
 * Who is signed in. Only the profile (name, company, roles — what the screens show) is kept in the browser's
 * storage; the tokens are not: the access token lives in memory and the refresh token in an HttpOnly cookie set
 * by the server (SessionCookies), out of reach of any script on the page.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set): AuthState => ({
      user:            null,
      accessToken:     null,
      expiresAt:       null,
      isAuthenticated: false,

      setAuth: (auth: AuthResponse) => {
        set({
          user: {
            fullName:         auth.fullName,
            email:            auth.email,
            userId:           auth.userId,
            companyId:        auth.companyId,
            companyName:      (auth as any).companyName,
            companyCode:      (auth as any).companyCode,
            subscriptionPlan: (auth as any).subscriptionPlan,
            platformAdmin:    auth.platformAdmin === true,
            platformCompany:  typeof auth.platformCompany === 'boolean' ? auth.platformCompany : undefined,
            consoleSaid:      typeof auth.platformAdmin === 'boolean',
            roles:            auth.roles       ?? [],
            permissions:      auth.permissions ?? [],
          },
          accessToken:     auth.accessToken ?? null,
          expiresAt:       expiryOf(auth.accessToken, (auth as any).expiresIn),
          isAuthenticated: true,
        })
      },

      setShared: (user: UserInfo, accessToken: string, expiresAt: number | null) =>
        set({ user: { ...user }, accessToken, expiresAt, isAuthenticated: true }),

      setAccessToken: (token: string | null) => set({ accessToken: token, expiresAt: expiryOf(token) }),

      logout: () => {
        // the assistant's conversation in this tab may hold the company's figures: it goes with the sign-in
        try {
          for (const k of Object.keys(sessionStorage)) if (k.startsWith('finvo-assistant:app') || k === 'finvo-assistant-open:app') sessionStorage.removeItem(k)
        } catch { /* no storage here */ }
        set({ user: null, accessToken: null, expiresAt: null, isAuthenticated: false })
      },
    }),
    {
      name:    'finvo-auth',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // the profile only — never a token
      partialize: (s: AuthState) => ({ user: s.user, isAuthenticated: s.isAuthenticated }) as any,
      // version 0 kept both tokens here: the refresh token moves into the cookie (once), the access token is dropped
      migrate: (persisted: any, version: number) => {
        if (version < 1 && persisted && typeof persisted.refreshToken === 'string' && persisted.refreshToken) {
          legacyRefreshToken = persisted.refreshToken
        }
        return { user: persisted?.user ?? null, isAuthenticated: !!persisted?.isAuthenticated } as any
      },
      // a copy restored from storage never carries a token into memory
      merge: (persisted: any, current: AuthState) => ({ ...current, user: persisted?.user ?? null, isAuthenticated: !!persisted?.isAuthenticated }),
    }
  )
)

/** The access token, for the API client (memory only). */
export const getAccessToken = () => useAuthStore.getState().accessToken

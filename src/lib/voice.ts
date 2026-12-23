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

/**
 * Voice for the AI Copilot, with the browser's own speech services: a question spoken in English or Hindi (Hinglish is
 * heard as either) is turned into words in the question box — the person checks them and presses Send; an answer can be
 * read aloud. Nothing is recorded by Finvosmart. Where the browser has no speech recognition (Firefox, some phones), the
 * microphone isn't offered. Voice never confirms a change: only the card's Confirm button does.
 */

export interface Listening { stop: () => void }

type Handlers = { onText: (text: string, final: boolean) => void; onEnd: () => void; onError: (message: string) => void }

function recognizer(): any {
  if (typeof window === 'undefined') return null
  const w = window as any
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

/** Why listening stopped, in the person's words. */
export function voiceError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed': return 'The microphone isn’t allowed for this site. Allow it in the browser’s address bar, then try again.'
    case 'no-speech': return 'I didn’t hear anything. Press the microphone and speak again.'
    case 'audio-capture': return 'No microphone was found.'
    case 'network': return 'Speech couldn’t be turned into words — the browser’s speech service is out of reach. Type your question instead.'
    case 'language-not-supported': return 'This browser can’t listen in that language. Try the other one, or type.'
    case 'aborted': return ''
    default: return 'Listening stopped. Type your question, or try again.'
  }
}

export const speechInput = {
  supported: () => !!recognizer(),
  /** Starts listening; the words so far arrive as they are heard (final: the browser is sure of them). */
  start(lang: 'en-IN' | 'hi-IN', h: Handlers): Listening | null {
    const R = recognizer()
    if (!R) { h.onError('This browser can’t listen. Type your question instead.'); return null }
    const r = new R()
    r.lang = lang
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    let ended = false
    r.onresult = (e: any) => {
      let text = '', final = false
      for (let i = 0; i < e.results.length; i++) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = true }
      h.onText(text.trim(), final)
    }
    r.onerror = (e: any) => { const m = voiceError(String(e?.error ?? '')); if (m) h.onError(m) }
    r.onend = () => { if (!ended) { ended = true; h.onEnd() } }
    try { r.start() } catch { h.onError('Listening couldn’t start. Try again.'); return null }
    return { stop: () => { try { r.stop() } catch { /* already stopped */ } } }
  },
}

/** Reads text aloud — in Hindi when it is written in Devanagari, else Indian English. */
export function speak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return
  stopSpeaking()
  const u = new SpeechSynthesisUtterance(text.slice(0, 4000))
  u.lang = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-IN'
  const voice = window.speechSynthesis.getVoices().find(v => v.lang === u.lang) ?? window.speechSynthesis.getVoices().find(v => v.lang.startsWith(u.lang.slice(0, 2)))
  if (voice) u.voice = voice
  u.rate = 1
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
}

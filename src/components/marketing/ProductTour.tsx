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

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

/*
 * The product tour on the home page: five of the app's screens, drawn in HTML in the app's own look, each with what to
 * notice, numbered on the screen and beside it. A server component — the tabs are radio buttons and CSS (globals.css,
 * "Product tour"), so every word is in the page's HTML and it works without JavaScript. The figures on the screens are
 * examples, and say so.
 */

type Step = { n: number; title: string; text: string; x: number; y: number }
type Tour = { id: string; tab: string; title: string; line: string; href: string; cta: string; steps: Step[]; screen: React.ReactNode }

const Row = ({ cells, bold, muted }: { cells: string[]; bold?: boolean; muted?: boolean }) => (
  <div className="ts-row" style={{ fontWeight: bold ? 600 : 400, color: muted ? 'var(--text-muted)' : undefined }}>
    {cells.map((c, i) => <span key={i}>{c}</span>)}
  </div>
)

const INVOICE = (
  <div className="ts-body">
    <div className="ts-head"><span>Tax invoice INV/26-27/000142</span><span className="ts-pill ts-ok">Issued</span></div>
    <div className="ts-grid2">
      <div className="ts-box"><p className="ts-k">Bill to</p><p>Shree Ganesh Hardware</p><p className="ts-k">27ABCPG1234K1Z5 · Maharashtra</p></div>
      <div className="ts-box"><p className="ts-k">Place of supply</p><p>Maharashtra (27)</p><p className="ts-k">CGST + SGST</p></div>
    </div>
    <div className="ts-table">
      <Row cells={['Item', 'HSN', 'Qty', 'Amount']} muted />
      <Row cells={['TMT bar 12 mm', '7214', '20', '₹1,12,000']} />
      <Row cells={['Binding wire', '7217', '5', '₹4,250']} />
      <Row cells={['CGST 9% + SGST 9%', '', '', '₹20,925']} />
      <Row cells={['Total', '', '', '₹1,37,175']} bold />
    </div>
    <div className="ts-actions"><span className="ts-btn">Send on WhatsApp</span><span className="ts-btn ts-btn-2">UPI QR + payment link</span></div>
  </div>
)

const PIPELINE = (
  <div className="ts-body">
    <div className="ts-head"><span>Sales pipeline</span><span className="ts-k">Drag a lead along</span></div>
    <div className="ts-board">
      {[['New', '#3b82f6', [['Kiran Patil', 'IndiaMART · TMT bars'], ['Seema Rao', 'Website form']]],
        ['Site visit', '#f59e0b', [['Nisha Shah', 'Instagram · 3 kW solar']]],
        ['Quote sent', '#14b8a6', [['Arun Mehta', 'JustDial · ₹2.4L']]],
        ['Won', '#22c55e', [['Vikram & Co', 'Referral · ₹5.1L']]]].map(([title, color, cards]) => (
        <div key={title as string} className="ts-col" style={{ borderTopColor: color as string }}>
          <p className="ts-col-t" style={{ color: color as string }}>{title as string}</p>
          {(cards as string[][]).map(([n, d], i) => <div key={n} className={i === 0 && title === 'New' ? 'ts-card ts-card-move' : 'ts-card'}><p>{n}</p><p className="ts-k">{d}</p></div>)}
        </div>
      ))}
    </div>
  </div>
)

const STOCK = (
  <div className="ts-body">
    <div className="ts-head"><span>Stock by godown</span><span className="ts-pill ts-warn">3 to reorder</span></div>
    <div className="ts-table">
      <Row cells={['Item', 'Main', 'Site B', 'Reorder at']} muted />
      <Row cells={['Cement OPC 53', '120 bags', '40 bags', '100']} />
      <Row cells={['TMT bar 12 mm', '1.8 t', '0.4 t', '3 t ⚠']} />
      <Row cells={['Binding wire', '32 kg', '—', '50 kg ⚠']} />
    </div>
    <div className="ts-grid2">
      <div className="ts-box"><p className="ts-k">Goods receipt GRN-0381</p><p>PO-0207 · 18 of 20 received</p></div>
      <div className="ts-box"><p className="ts-k">Moved by</p><p>Invoices, bills, transfers</p></div>
    </div>
  </div>
)

const COPILOT = (
  <div className="ts-body">
    <div className="ts-head"><span>AI Copilot</span><span className="ts-k">English · हिंदी · Hinglish</span></div>
    <div className="ts-chat">
      <p className="ts-q">Kaun se customers ka payment pending hai?</p>
      <div className="ts-a"><p>Three customers owe ₹4,82,300 — ₹1,90,000 of it overdue.</p><p className="ts-k">From your own records · Send reminders?</p></div>
      <p className="ts-q">📎 bill.pdf — enter this bill</p>
      <div className="ts-a ts-card-act"><p>Draft bill from Kumar Steel · 4 lines · GST ₹18,540</p><p><span className="ts-btn">Confirm</span></p></div>
    </div>
  </div>
)

const TASKS = (
  <div className="ts-body">
    <div className="ts-head"><span>Tasks</span><span className="ts-k">The team&apos;s board</span></div>
    <div className="ts-board ts-board-3">
      {[['To do', '#3b82f6', [['Call Nisha about the quote', 'Due today · Ravi'], ['Send statement to Kumar Steel', 'Due 28 Dec · Asha']]],
        ['Doing', '#f59e0b', [['Site survey — Rooftop 3 kW', 'Project · Meena']]],
        ['Done', '#22c55e', [['GSTR-1 for November', 'Done · Asha']]]].map(([title, color, cards]) => (
        <div key={title as string} className="ts-col" style={{ borderTopColor: color as string }}>
          <p className="ts-col-t" style={{ color: color as string }}>{title as string}</p>
          {(cards as string[][]).map(([n, d]) => <div key={n} className="ts-card"><p>{n}</p><p className="ts-k">{d}</p></div>)}
        </div>
      ))}
    </div>
  </div>
)

const TOURS: Tour[] = [
  { id: 'invoice', tab: 'Invoice & GST', title: 'From customer to payment, with GST worked out', line: 'One invoice fills the books, the stock and GSTR-1.',
    href: '/gst-billing-software', cta: 'GST billing', screen: INVOICE, steps: [
      { n: 1, title: 'Pick the customer', text: 'Their GSTIN and state fill in; CGST + SGST or IGST follow the place of supply.', x: 30, y: 30 },
      { n: 2, title: 'Add the items', text: 'Each item brings its HSN code and GST rate.', x: 12, y: 58 },
      { n: 3, title: 'Issue it', text: 'It posts to the books, moves the stock and is ready for GSTR-1.', x: 86, y: 16 },
      { n: 4, title: 'Get paid', text: 'Send it on WhatsApp or email with a UPI QR code and a payment link.', x: 30, y: 90 },
    ] },
  { id: 'leads', tab: 'Leads pipeline', title: 'Every enquiry on one board', line: 'Leads come in by themselves and move along as you work them.',
    href: '/features', cta: 'CRM', screen: PIPELINE, steps: [
      { n: 1, title: 'Leads arrive by themselves', text: 'From your website form or QR code, IndiaMART, JustDial, Google and Facebook lead ads, WhatsApp and forwarded emails.', x: 14, y: 34 },
      { n: 2, title: 'Drag to the next stage', text: 'Name the stages your way — Enquiry, Site visit, Quote sent.', x: 40, y: 50 },
      { n: 3, title: 'See the whole story', text: 'Calls, notes, enquiring again and each stage change in the lead’s history; a reason when one is lost.', x: 64, y: 50 },
      { n: 4, title: 'Won? Quote it', text: 'Make them a customer and send the quotation from the same card.', x: 88, y: 50 },
    ] },
  { id: 'stock', tab: 'Stock', title: 'Stock you can trust, godown by godown', line: 'Every invoice, bill and transfer moves it — nothing typed twice.',
    href: '/inventory-management-software', cta: 'Inventory', screen: STOCK, steps: [
      { n: 1, title: 'By godown', text: 'See what is where, and move it between godowns.', x: 50, y: 30 },
      { n: 2, title: 'Reorder in time', text: 'Items below their reorder level are flagged to buy.', x: 88, y: 52 },
      { n: 3, title: 'Received against the order', text: 'Gate entries and goods receipts count what came in against the purchase order.', x: 25, y: 86 },
    ] },
  { id: 'copilot', tab: 'AI Copilot', title: 'Ask your business anything', line: 'Answers from your own figures, in the words you use.',
    href: '/features', cta: 'AI Copilot', screen: COPILOT, steps: [
      { n: 1, title: 'Ask the way you talk', text: 'English, Hindi or Hinglish — typed or spoken.', x: 70, y: 26 },
      { n: 2, title: 'Answers from your records', text: 'Dues, cash, GST, stock and more — never more than your role allows.', x: 30, y: 44 },
      { n: 3, title: 'It prepares, you confirm', text: 'A bill from a photo, a change to a document, an automation — nothing is saved until you press Confirm.', x: 40, y: 82 },
    ] },
  { id: 'tasks', tab: 'Team tasks', title: 'The team’s work, on one board', line: 'To do, doing, done — with owners, due dates and reminders.',
    href: '/features', cta: 'Tasks', screen: TASKS, steps: [
      { n: 1, title: 'Drag it along', text: 'From to do to doing to done.', x: 20, y: 30 },
      { n: 2, title: 'Give it to someone', text: 'They are told, and see it on their board.', x: 22, y: 64 },
      { n: 3, title: 'Never miss a due date', text: 'Each morning, tasks due that day remind their owner.', x: 55, y: 48 },
      { n: 4, title: 'On the lead, customer or project', text: 'Open the task from its record, or the record from its task.', x: 86, y: 48 },
    ] },
]

export function ProductTour() {
  return (
    <div className="tour" data-testid="product-tour">
      {TOURS.map((t, i) => <input key={t.id} type="radio" name="tour" id={`tour-${t.id}`} className="tour-radio" defaultChecked={i === 0} aria-label={t.tab} />)}
      <div className="tour-tabs">
        {TOURS.map(t => <label key={t.id} htmlFor={`tour-${t.id}`} className="tour-tab" data-tour={t.id}>{t.tab}</label>)}
      </div>
      <div className="tour-panels">
        {TOURS.map(t => (
          <div key={t.id} className={`tour-panel tour-panel-${t.id}`} data-panel={t.id}>
            <div className="tour-screen" aria-hidden="true">
              <div className="tour-frame">
                <div className="tour-bar">{['#EF4444', '#F59E0B', '#22C55E'].map(c => <i key={c} style={{ background: c }} />)}<span>finvosmart.com</span><em>Example figures</em></div>
                {t.screen}
                {t.steps.map(s => <span key={s.n} className="tour-dot" style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${(s.n - 1) * 0.9}s` }}>{s.n}</span>)}
              </div>
            </div>
            <div className="tour-text">
              <h3>{t.title}</h3>
              <p className="tour-line">{t.line}</p>
              <ol className="tour-steps">
                {t.steps.map(s => <li key={s.n}><span className="tour-n">{s.n}</span><div><strong>{s.title}</strong><p>{s.text}</p></div></li>)}
              </ol>
              <Link href={t.href} className="tour-more">More on {t.cta} <ArrowRight size={14} aria-hidden /></Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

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

/**
 * Privacy Policy and Terms of Service content.
 *
 * Rules for this file:
 *  • Describe only data flows that really exist. (E-signing is not integrated yet; when it
 *    is, add its provider to "sharing". Voice in the AI Copilot is the browser's own
 *    speech service: described under "The AI assistant".)
 *  • When you change either document, bump LEGAL_VERSION *and* TERMS_VERSION in
 *    backend AuthService.java — a test checks they match — and update LEGAL_UPDATED.
 *  • Have a lawyer review before relying on these documents.
 */

export const LEGAL_VERSION = '2026-12-22'
export const LEGAL_UPDATED = '22 December 2026'

export const LEGAL_ENTITY = {
  name: 'Navgrow Engineering Service Pvt. Ltd.',
  cin: 'U29302WB2025PTC281015',
  email: 'contact@finvosmart.com',
  // Registered office address, as on the certificate of incorporation. Shown on the
  // legal pages once filled in.
  address: '',
}

export interface LegalSection { id: string; h2: string; paragraphs?: string[]; bullets?: string[]; after?: string[] }
export interface LegalDoc { key: 'privacy' | 'terms'; h1: string; intro: string; sections: LegalSection[] }

const E = LEGAL_ENTITY.email

export const PRIVACY: LegalDoc = {
  key: 'privacy',
  h1: 'Privacy Policy',
  intro: `Finvosmart is a product of ${LEGAL_ENTITY.name} (CIN ${LEGAL_ENTITY.cin}), a company registered in India. This notice explains what personal data we process when you visit finvosmart.com or use the Finvosmart app, why we process it, and your rights under India's Digital Personal Data Protection Act, 2023 (DPDP Act).`,
  sections: [
    { id: 'roles', h2: 'Your data, and your business\'s data', paragraphs: [
      'When you create an account, sign in or contact us, we decide how your personal data is used. For that data, we are the Data Fiduciary under the DPDP Act.',
      'Your business also uses Finvosmart to keep records about other people — customers, vendors, employees and people who enquire about its products (leads). For those records, your business is the Data Fiduciary. We process them only on your business\'s instructions, to provide the service, as a Data Processor. Requests about those records should go to the business that holds them, and we will help it respond.',
    ]},
    { id: 'collect', h2: 'Personal data we collect', bullets: [
      'Account details: your name, email address, mobile number (if you give it) and password. Passwords are stored only as a one-way bcrypt hash, which nobody — including us — can read.',
      'Company details: your business name and, if you add them, your GSTIN, address and other registration details.',
      'If you sign up or sign in with Google: your name, email address and profile photo, after Google confirms your identity, and Google\'s ID for your Google account, so we recognise it next time. We never see your Google password.',
      'Records you add while using Finvosmart, such as invoices, customer and vendor details, and employee records.',
      'Security and usage data: IP address, browser type, sign-in times and server logs of requests to our service. For each signed-in device we keep its browser, IP address and when it was last used, so you can see your devices and sign any of them out.',
      'To give each business and person one free trial: a one-way hash (SHA-256) of the sign-up email address, mobile number and PAN — not the details themselves.',
      'If you subscribe: the plan, the users paid for on a plan priced for each user, the amounts, any discount code used, and Razorpay\'s reference for each payment. Card, UPI and bank details are entered with Razorpay, not with us, and we never see them.',
      'Messages you send us, such as support requests and requests for a demo or a call back on our website — and, when you ask for a setup call or a data import in the app (or a demo or a call back on our website), the day, time and language that suit you, the number to call and your note. Files you send us to import are used only to import them into your account.',
      'How you found us, if you sign up or ask for a demo: the campaign tags of the link that brought you (utm_source, utm_medium and the like), an ad\'s click ID, the name of the website you came from (not the page) and the page you landed on — see "Cookies and tracking".',
      'Questions you ask the AI assistant ("Ask Finvosmart" and the AI Copilot), its answers, and the changes you ask it to prepare. We use them to answer, and keep the conversation only if your company has chosen to keep conversations — see "The AI assistant" below.',
    ]},
    { id: 'use', h2: 'Why we use it', bullets: [
      'To create your account and company, and to sign you in securely.',
      'To provide the features you use — GST invoicing, e-invoicing, inventory, CRM, HR and the rest of Finvosmart.',
      'To send emails about your account: welcome messages, sign-in codes, password resets, your plan (trial and renewal reminders, payments) and important service updates — and, unless you turn them off, alerts that need you now (such as a bank account changed in your records) and a morning summary of what is due. Each alert and summary email has a link that turns it off, and you can choose on the Notifications page.',
      'To answer your questions and give support.',
      'To answer questions you ask the AI assistant, and to prepare the changes you ask it for and save them when you confirm them.',
      'To keep the service secure: to detect abuse, prevent fraud and investigate incidents.',
      'To meet our legal obligations, such as keeping records required by law.',
    ], after: [
      'We use personal data only for these purposes. We do not sell personal data, and we do not use it for advertising.',
    ]},
    { id: 'sharing', h2: 'Who we share it with', paragraphs: [
      'We share personal data only with service providers that help us run Finvosmart, only as much as each needs, and only for the purposes above:',
    ], bullets: [
      'Our hosting provider, which runs the servers that store Finvosmart\'s data.',
      'Our email delivery provider, which sends account emails such as sign-in codes and password resets.',
      'Google, if you sign up or sign in with Google: the button and the sign-in window come from Google, which handles that step under its own privacy policy and then tells us who you are. We check its answer with the public keys Google publishes; we don\'t send your data to Google.',
      'Meta\'s WhatsApp Business service, only if your business turns on WhatsApp sending: the recipient\'s number and the message or invoice being sent.',
      'Google Ads, only if you came to us from a Google ad and then signed up: we may give Google back that ad click\'s ID and the time you signed up, so it can count the sign-up for the ad. Nothing else about you is sent.',
      'Razorpay, our payment partner, when you subscribe to a paid plan: the amount, your company name, and the name, email address and mobile number entered at checkout. Razorpay processes the payment under its own privacy policy.',
      'The Government of India\'s e-invoice (IRP) and e-way bill systems, only when you generate an e-invoice or e-way bill: the invoice details the law requires, including your customer\'s GSTIN.',
      'The provider of the AI model the AI assistant may pass a question to — Anthropic (Claude), OpenAI or Google (Gemini), whichever Finvosmart has set up — only when it does: what is described under "The AI assistant" below.',
      'The email service that receives enquiries forwarded to a business\'s lead-capture email address, only if the business uses one: the forwarded email, which the service passes on to us — see "Leads your business collects" below.',
    ], after: [
      'We may also disclose personal data where the law requires it, for example to comply with a valid order from a court or government authority.',
    ]},
    { id: 'cookies', h2: 'Cookies and tracking', paragraphs: [
      'We do not use advertising or analytics trackers. To keep you signed in, our server sets one cookie (finvo_rt) that holds your sign-in: it is HttpOnly (scripts in the page can\'t read it), sent only to our sign-in service, and never to other websites. The app keeps your name, company and preferences, such as the light or dark theme, in your browser\'s local storage. Signing out ends your session on our server and removes the cookie.',
      'If you come to our website from a link with campaign tags or an ad\'s click ID, or from another website, your browser keeps — in its own storage, not in a cookie, for up to 90 days — those tags, the other website\'s name and the page you landed on. They stay on your device unless you sign up or ask for a demo; then they are sent with it and kept with your company\'s or your request\'s record, so we know which campaigns, search engines and websites bring customers. Clearing your browser\'s site data removes them.',
      'When you subscribe, the payment window is loaded from Razorpay, which may use its own cookies under Razorpay\'s privacy policy.',
      'Where Google sign-in is offered, the sign-in and sign-up pages load Google\'s button from Google, which may use Google\'s own cookies under Google\'s privacy policy.',
      'A conversation with the AI assistant is kept in your browser\'s session storage for that tab only, so it stays while you move between pages. It is gone when the tab is closed, when you start a new conversation, or when you sign out — and it is kept on our server too only if your company keeps conversations (see "How long we keep it").',
    ]},
    { id: 'security', h2: 'How we protect it', bullets: [
      'Encrypted connections (HTTPS) between your browser and our servers.',
      'Passwords stored only as bcrypt hashes.',
      'Role-based access, so each person sees only what their role allows.',
      'Strict separation between companies: one company can never see another company\'s data.',
      'Rate limits on sign-in and sign-up to stop automated attacks.',
      'Keys and tokens a business gives us to collect its leads (its IndiaMART key, its Facebook pages\' tokens, its Google Ads key) are stored encrypted; a key for the leads API only as a one-way hash.',
    ], after: [
      'No system is perfectly secure. If a breach affects your personal data, we will inform you and the Data Protection Board of India as the DPDP Act requires.',
    ]},
    { id: 'retention', h2: 'How long we keep it', bullets: [
      'We keep account and company data for as long as your account is open.',
      'When an account is closed, we delete or anonymise its personal data unless the law requires us to keep it longer — for example, tax records — or we need it to resolve a dispute. Before deleting a company\'s data, we give the business a chance to export it.',
      'We keep security logs for at least one year, as the DPDP Rules require.',
      'The log of enquiries received from a business\'s lead sources (when, from where, what became of each, and the person\'s name and contact) is kept for 90 days. The leads themselves are the business\'s records: they stay until the business deletes them or closes its account.',
      'A file attached in the AI Copilot is kept on our server for 24 hours, for the person who attached it only, and then deleted; if a bill made from it is confirmed, the file is kept with that bill, as a file attached on the bill\'s own page is.',
      'Conversations with the AI assistant are kept on our server only if your company has turned on "Keep conversations" (Settings → AI assistant, off until a company admin turns it on): then each person\'s own are kept for 90 days after their last message, seen only by them, and deleted earlier when they delete them or when the company turns this off. Otherwise our server keeps only daily counts — how many questions were asked, how much of the AI model they used, and how many answers were marked helpful or not — not what was asked or answered. A change the assistant prepared, whether it was confirmed, and a log of which look-ups it ran for whom and with what outcome (not the figures found) are kept for about 13 months, as a record of what was done.',
    ]},
    { id: 'rights', h2: 'Your rights', paragraphs: ['Under the DPDP Act, you can:'], bullets: [
      'Ask for a summary of the personal data we hold about you and how we use it.',
      'Ask us to correct, complete or update it.',
      'Ask us to erase it, unless we must keep it by law.',
      'Withdraw consent you have given. This does not affect processing already done, and we may then be unable to provide some services.',
      'Nominate someone to exercise these rights for you if you die or become unable to.',
      'Raise a grievance with us.',
    ], after: [
      `To use any of these rights, email ${E}. We may need to confirm your identity first. We aim to reply quickly, and we will always respond within 90 days — the maximum the DPDP Rules allow.`,
      'For records a business keeps about you in Finvosmart (for example as its customer or employee), please contact that business; we will help it respond.',
    ]},
    { id: 'grievances', h2: 'Grievance Officer and complaints', paragraphs: [
      `You can contact our Grievance Officer at ${E} — please put "Grievance" in the subject line. If you are not satisfied with our response, you can complain to the Data Protection Board of India.`,
    ]},
    { id: 'children', h2: 'Children', paragraphs: [
      'Finvosmart is a tool for businesses and is not meant for anyone under 18. We do not knowingly collect children\'s personal data. If you believe a child has given us personal data, contact us and we will delete it.',
    ]},
    { id: 'leads', h2: 'Leads your business collects', paragraphs: [
      'A business can have enquiries come into Finvosmart by themselves (CRM → Lead sources). The person who enquires is the business\'s contact: the business is the Data Fiduciary for what they send, and we process it for the business, as for its other records. What comes in, from where:',
    ], bullets: [
      'Its website form, link and QR code: what the person types (name, mobile number, email, company, city, what they need and their message, as the business chose), the page and campaign tags the form was on, and the business\'s consent text if it added one. The form says which business it is for. To stop abuse, the sender\'s IP address is used, only in our server\'s memory and not kept, to limit how many enquiries one address can send; a hidden field and the time taken to fill the form are used to set spam aside.',
      'IndiaMART and JustDial: the enquiries those services received for the business — sent by them to the address the business gave them, or, for IndiaMART, read from IndiaMART with the business\'s own CRM key.',
      'Google Ads lead forms: what a person filled in the business\'s lead form on a Google ad, sent by Google with the business\'s key.',
      'Facebook and Instagram lead ads: once a business\'s admin connects its Facebook pages, Meta tells us of each new lead on them and we read it from Meta with the page\'s token — only the leads of the pages connected. The business can disconnect a page at any time.',
      'WhatsApp: messages sent to the business\'s WhatsApp Business number, which Meta passes on when the business sets this up.',
      'Email: enquiries the business forwards to its own capture address, and leads its other tools send through its API key.',
    ], after: [
      'Each enquiry becomes a lead with its source, or is added to the open lead of someone who asked before. A person who wants to see, correct or erase what a business holds about them should ask that business; we will help it respond.',
    ]},
    { id: 'assistant', h2: 'The AI assistant', paragraphs: [
      'Finvosmart\'s website and app have an AI assistant — "Ask Finvosmart", and in the app the AI Copilot — that answers questions about Finvosmart, GST and running your business. Most questions are answered by Finvosmart\'s own server, from Finvosmart\'s own guide and pages — and, in the app, from the company\'s figures if the company allows it (below) — and nothing of them leaves Finvosmart. A question it can\'t answer itself may be passed to an AI model, where Finvosmart has switched that on: Claude, by Anthropic; a model by OpenAI; or Gemini, by Google — whichever Finvosmart has set up (if one fails, another of these may answer instead). Only then does our server send that provider:',
    ], bullets: [
      'the conversation so far (the latest questions and answers) and the page it was asked from;',
      'in the app, also the first name of the person asking, their role and their company\'s name, so it can answer for them; and',
      'only if the company has turned on "Answers from your company\'s figures" (Settings → AI assistant, off until a company admin turns it on): the figures needed for that answer — for example, which invoices are overdue, with the customer\'s name and the amount — and the details of a change the person asked it to prepare. It looks only at what the person asking may open in Finvosmart and their company\'s plan includes; and',
      'a file the person attached in the AI Copilot (a supplier\'s bill or a receipt, as a photo or a PDF) — only in a company that allows answers from its figures: pictures of its first pages, and the text of a PDF, made in the person\'s own browser, so the AI model can read it.',
    ], after: [
      'The provider processes these to write the answer, as our service provider under its business (paid) terms, under which it doesn\'t use them to train its models and keeps them only for a limited time (for example, to watch for abuse). Its servers are outside India, for example in the United States. Each answer says who wrote it: "Finvosmart" for our own server, or the AI model\'s name (such as "Claude (AI)").',
      'The assistant never changes your records by itself. Where the company allows it, it can prepare a change you ask for — a customer, a lead, a supplier, a draft quotation or invoice, a draft purchase order, a project milestone, your own leave application, payment reminder emails, a change to an existing document, an automation, or a draft bill read from a file you attached — and show you exactly what will be saved. It is saved only when you press Confirm, once, and only if your role and your company\'s plan allow it on Finvosmart\'s pages. Payment reminders you confirm are emailed to your customers, as the invoice\'s own "Send reminder" does.',
      'Voice: in the AI Copilot you can speak a question instead of typing it. Your browser turns your speech into text using its own speech service — in Google Chrome, for example, Google\'s — under the browser maker\'s terms; Finvosmart receives only the text, after you press Send, and never the recording. Answers read aloud use the voices on your own device.',
      'We keep the conversation only if your company has turned on "Keep conversations" (see "How long we keep it"). On the website, your IP address is used in memory to limit how many questions can be asked, and is not sent to the AI provider. A conversation reaches people only if you send it: "Email this chat to support" in the app sends it to our support team with your name and email, so we can reply; "Talk to our team" on the website sends the details you type to our sales team.',
      'Please don\'t type passwords, OTPs, card or bank details, or Aadhaar numbers into the assistant. It will never ask for them.',
      'Links in its answers go to pages of Finvosmart or to the government\'s own sites (such as the GST portal), which open apart and have their own privacy policies.',
    ]},
    { id: 'storage', h2: 'Where your data is stored', paragraphs: [
      'Your data is stored on servers operated by our hosting provider. Questions the AI assistant answers itself stay on our servers; those it passes to an AI model are answered on that provider\'s servers outside India, as described above. Whenever personal data is transferred outside India, we do so only as permitted under Indian law.',
    ]},
    { id: 'changes', h2: 'Changes to this policy', paragraphs: [
      'When this policy changes, we will update the date at the top. For significant changes, we will also tell you by email or in the app.',
    ]},
  ],
}

export const TERMS: LegalDoc = {
  key: 'terms',
  h1: 'Terms of Service',
  intro: `These terms govern your use of Finvosmart, provided by ${LEGAL_ENTITY.name} (CIN ${LEGAL_ENTITY.cin}). By creating an account or using Finvosmart, you agree to them on behalf of your business. If you do not agree, please do not use Finvosmart. Our Privacy Policy explains how we handle personal data.`,
  sections: [
    { id: 'eligibility', h2: 'Who can use Finvosmart', paragraphs: [
      'Finvosmart is for businesses and professionals. You must be at least 18 years old and authorised to act for the business you register.',
    ]},
    { id: 'accounts', h2: 'Your account', bullets: [
      'Each business gets its own company account with a company code. Keep your company code, email and password safe; you are responsible for activity under your account.',
      'Your account admin decides who in your business gets access and what each person\'s role allows.',
      `Tell us immediately at ${E} if you suspect unauthorised access.`,
    ]},
    { id: 'plans', h2: 'Free trial, plans and payment', paragraphs: [
      'New businesses get a 14-day free trial, with no credit card required (7 days for businesses that signed up before 8 December 2026). One free trial is given per business (its PAN) and per person (their email address and phone number).',
      'Plans differ in the users, branches, modules and features they include — the Essentials plan, for example, does not include payroll and HR, projects, the online store or warranty claims. The pricing page says what each plan includes. Every plan, and the free trial, includes a setup call with our team and our importing your data for you, at no charge.',
      'During the trial you can create and view everything in Finvosmart. Downloading, printing and exporting documents, and sending them to customers or suppliers (by email, WhatsApp or a link), need a paid plan; in the trial an invoice’s on-screen preview is marked “Free trial”. Subscribing during the trial keeps its remaining free days: the paid period starts when the trial ends.',
      'When the trial, or a paid period, ends without a paid plan, your account stays open read-only: you can sign in, view your records and subscribe, but not add, change, download or send anything. Your data is not deleted. Links you sent to customers while you had a paid plan keep working, so they can still view and pay. Choosing a paid plan restores full access straight away.',
      'Paid plans are billed monthly or yearly in advance through our payment partner, Razorpay, and do not renew by themselves: we remind you by email before a period ends. Some features, such as customising document templates, are only in the paid plans.',
      'Some plans are priced for each user: you choose how many users to pay for — at least the users switched on in your account — and that number is the most who can be switched on at a time. You can add users during a paid period; they are charged for the paid days left in it.',
      'We may give discount codes, or a coupon for one business only. A code takes the percentage or amount it states off a plan\'s price before GST, for the plans, billing, dates and number of uses it states; it is checked when you pay and applies only to the period paid for with it. If a code takes off the whole price, the plan starts without a payment.',
      'Plans and prices are shown on our pricing page and may change. We will give you advance notice before a price change applies to you. Applicable taxes, such as GST, are charged as required by law.',
    ]},
    { id: 'your-data', h2: 'Your data', paragraphs: [
      'You own the data you put into Finvosmart. You permit us to store and process it only to provide the service to you, as described in our Privacy Policy. While you have a paid plan, you can export your records, such as invoices and GST return files, at any time. Without one, ask us and we will send you a copy of your data.',
    ]},
    { id: 'compliance', h2: 'Your responsibilities, including tax compliance', paragraphs: [
      'Finvosmart helps you prepare invoices, GST returns and other records, but you remain responsible for:',
    ], bullets: [
      'the accuracy of the information you enter, including GST rates and HSN/SAC codes;',
      'reviewing documents and returns before you issue or file them; and',
      'meeting your own legal and tax obligations.',
    ], after: [
      'Finvosmart is a software tool. It is not tax, legal or accounting advice.',
    ]},
    { id: 'acceptable-use', h2: 'Acceptable use', paragraphs: ['You agree not to:'], bullets: [
      'use Finvosmart for anything unlawful or fraudulent, including fake invoices;',
      'try to access other companies\' data, or our systems, without permission;',
      'disrupt the service, probe it for vulnerabilities, or overload it — for example with automated scraping or load testing — without our written permission;',
      'upload malware;',
      'send spam or unsolicited messages using the WhatsApp or email features;',
      'collect leads, through a form or any lead source, from people who haven\'t agreed to be contacted, or without telling them who is collecting their details; or',
      'copy, resell or reverse-engineer the software.',
    ], after: [
      `If you find a security issue, please report it to ${E}.`,
    ]},
    { id: 'assistant', h2: 'The AI assistant', paragraphs: [
      'The AI assistant — "Ask Finvosmart" and the AI Copilot — answers questions itself from Finvosmart\'s own guide, pages and — where allowed — your figures, and, where switched on, with an AI model (Claude by Anthropic, a model by OpenAI, or Gemini by Google). Its answers are written automatically and can be wrong or incomplete — check them, and any figures it gives, against your records before you rely on them. Like the rest of Finvosmart, it gives general information, not tax, legal or accounting advice; GST figures it prepares are for checking, and returns are filed by you on the GST portal.',
      'It never changes your records by itself. Where your company allows it, it can prepare a change you ask for and show you exactly what will be saved; the change is made only when you confirm it, and only if your role and your plan allow it. You are responsible for checking a change before you confirm it, as if you had made it on the page. A company admin decides whether it may answer from the company\'s figures, whether it may prepare changes, and whether conversations are kept; it never shows anyone more than their role may open. To keep it available for everyone, the number of questions each company and each website visitor can ask, and of changes it prepares, in a day is limited. Don\'t use it to send anything unlawful, or to try to make it reveal or do what it is not meant to.',
    ]},
    { id: 'third-party', h2: 'Third-party services', paragraphs: [
      'Some features connect to services we do not control, such as the Government\'s GST, e-invoice and e-way bill systems, WhatsApp, Google, IndiaMART, JustDial and Meta (Facebook and Instagram lead ads, when you connect them to collect leads), and Anthropic, OpenAI or Google (for the AI assistant), and your browser\'s speech service (for voice). Their own terms apply, and we are not responsible for their availability or errors — for example, when a government portal is down.',
    ]},
    { id: 'availability', h2: 'Availability and changes', paragraphs: [
      'We work to keep Finvosmart available and secure, but we cannot promise it will be uninterrupted or error-free. We may carry out maintenance and change or improve features. If we remove a feature you rely on, we will try to give you reasonable notice.',
    ]},
    { id: 'termination', h2: 'Ending your account', paragraphs: [
      'You can stop using Finvosmart at any time. We may suspend or close an account that breaches these terms, is not paid for, or puts the service or other people at risk; where reasonable, we will warn you first.',
      'After an account closes, we will give you a reasonable opportunity to get a copy of your data, unless the law prevents it, and then delete it as described in our Privacy Policy.',
    ]},
    { id: 'ip', h2: 'Our software and brand', paragraphs: [
      `Finvosmart, its software and its brand belong to ${LEGAL_ENTITY.name}. These terms give you the right to use the service; they do not transfer any ownership.`,
    ]},
    { id: 'liability', h2: 'Disclaimer and limitation of liability', paragraphs: [
      'Finvosmart is provided "as is". To the extent the law allows, we are not liable for indirect or consequential losses, such as lost profits, and our total liability for any claim is limited to the amount you paid us for Finvosmart in the 12 months before the claim. Nothing in these terms limits liability that cannot be limited under Indian law.',
    ]},
    { id: 'indemnity', h2: 'Indemnity', paragraphs: [
      'If someone makes a claim against us because of data you put into Finvosmart or your breach of these terms, you will cover the reasonable costs that result.',
    ]},
    { id: 'law', h2: 'Governing law and disputes', paragraphs: [
      'These terms are governed by the laws of India. Before going to court, we will both try to resolve any dispute informally by contacting each other. If that fails, the courts at Kolkata, West Bengal, have exclusive jurisdiction.',
    ]},
    { id: 'changes', h2: 'Changes to these terms', paragraphs: [
      'We may update these terms. We will change the date at the top and, for significant changes, tell you in advance by email or in the app. If you keep using Finvosmart after the changes take effect, the updated terms apply.',
    ]},
  ],
}

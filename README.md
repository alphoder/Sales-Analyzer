# Sales Analyzer

Upload a sales call and get a transcript, a lead category (hot, warm, cold, not interested), a coaching report scored against the manager's rules, and a WhatsApp follow-up for the caller to approve.

## Run it

Needs Node 22.18 or newer and `ffmpeg`.

```bash
npm install
cp .env.example .env.local   # then add your GEMINI_API_KEY
npm run build
npm start
```

Open http://localhost:3210 and upload `demo/demo_call.mp3`. The voices, people and company in it are fictional.

Run `npm test` for the scoring checks.

## How it works

- `lib/pipeline.ts`: transcript, analysis and customer-reply prompts
- `lib/gemini.ts`: tries `gemini-4-hydrogen`, then `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite`
- `lib/clean.ts`: totals the scores in code and drops mistakes that do not point at something the caller said
- `lib/store.ts`: saves everything in `data/`. Delete that folder to reset the demo

## Before real customer calls

This is a demo. It has no login, WhatsApp is simulated, the dashboard includes sample leads, and audio goes to Google Gemini. It stores data on local disk, so it will not work on serverless hosts such as Vercel as it is.

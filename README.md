# Sales Analyzer

Upload a sales call and get two reports: how the caller did, scored against the manager's rules, and what the customer wants and how to convert them. Both save as one PDF. Every tag, score and mistake links to the moment in the recording.

- **Three views:** a sales caller sees their own work, a manager coaches their team and chases leads, and an admin compares floors and managers and runs the setup
- **Find anything:** filters, sorting and CSV downloads on leads, people, re-approach, follow-ups, dead air, transfers and insights
- **WhatsApp:** send automatically, or verify each message first. Each message shows its category and cost
- **AI analysis button:** suggests what to do next for a team, a caller or one customer
- **Coaching loop:** SpeakCoach practice for the weakest rule, and a brief for the live call helper

## Run it

Needs Node 22.18 or newer and `ffmpeg`.

```bash
npm install
cp .env.example .env.local   # then add GEMINI_API_KEY, and SPEAKCOACH_API_KEY for practice links
npm run build
npm start
```

Open http://localhost:3210. One demo call is already there. To see the AI work, add `demo/demo_call.mp3` as a new call. The voices, people and company in it are fictional.

Data is kept in `data/state.json`. Set `DATABASE_URL` in `.env.local` to use Postgres instead: the table is made for you and filled from that file the first time. Recordings always stay on the computer they were added from.

Run `npm test` for the scoring checks. Set `TEST_DATABASE_URL` to an empty throwaway database to check saving too.

## How it works

- `lib/pipeline.ts`: transcript, analysis and customer-reply prompts
- `lib/gemini.ts`: tries `gemini-4-hydrogen`, then `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite`
- `lib/clean.ts`: totals the scores in code, sets the lead category from the lead score, and drops anything that does not point at a real line
- `lib/rows.ts`: filters, team hierarchy, statistics and CSV
- `lib/speakcoach.ts`: finds practice scenarios. It sends a few general search words for the scoring rule, never call or customer details
- `lib/waba.ts`: WhatsApp categories and Meta's rates. Check these each quarter
- `lib/samples.ts`: the 800 invented calls, 20 for each of 40 callers
- `lib/store.ts`: saves everything in `data/`. Delete that folder to reset the demo

## Before real customer calls

This is a demo. It has no login (the role switch only changes what is shown), WhatsApp is simulated, most dashboard numbers are invented samples, the live helper is not connected, and audio goes to Google Gemini. 

## On Vercel

The demo call and all pages work. Set `DATABASE_URL` to a Postgres address to keep changes. Without it they are temporary, because Vercel has no permanent disk. Adding new recordings needs `ffmpeg` and larger uploads than Vercel allows, so do that on your own computer. Set `GEMINI_API_KEY` and `SPEAKCOACH_API_KEY` in the project settings for the AI button, WhatsApp replies and practice links. There is no login, so anyone with the link can use those keys and change or delete the data.

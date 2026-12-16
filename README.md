# The World Word

A full-stack web app: the homepage shows one word, and visitors can pay to replace it. Issue number N costs N dollars, and past words stay in a public archive.

**Live:** https://www.theworldword.com

## Technologies

- Next.js 14 (App Router) and TypeScript
- React
- Tailwind CSS
- Supabase (PostgreSQL, SQL migrations, Row Level Security)
- Stripe Checkout and webhooks
- Zod validation
- Cloudflare Turnstile
- Vercel (hosting, cron jobs, analytics)

## Features

- Payment queue so that two people cannot buy the same issue
- Profanity filter for words, signatures and comments, plus manual moderation
- Signature-verified webhook with automatic refunds
- Admin panel with moderation, signed session cookie and login rate limit
- Per-IP rate limits, Content Security Policy and security headers
- Public archive, leaderboard, discussions, stream overlay, generated share images

## How it was built

I built this with **Claude Code** (Anthropic's AI coding agent) as my development tool. I described what each section should do, reviewed the result in the browser on desktop and mobile, asked for changes, and decided what to keep.

- Built feature by feature from a written specification
- Kept separate development and production databases; secrets live in environment variables
- Note: the profanity word list is omitted from this copy

## Run locally

```bash
npm install
cp .env.example .env.local   # add your own Supabase and Stripe test keys
npm run dev
```

## About this copy

This is a portfolio copy. Contact details, reviews and service IDs were replaced with placeholders, and private documents were removed. Photos and business names belong to their owners.

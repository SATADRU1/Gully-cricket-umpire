# GullyUmpire

Cricket scoring, DRS replay and pitch-overlay tools for gully matches.

**Live app:** https://gully-cricket-umpire.vercel.app

## Features
- Ball-by-ball scoring, match history, cloud sync (Supabase)
- Camera with DRS replay, pitch overlay and an LBW checklist
- Pair a tripod phone with a laptop over WebRTC
- Android app, built by GitHub Actions

## Run locally
    npm install
    cp apps/web/.env.example apps/web/.env.local   # then fill in your keys
    npm run dev --workspace @gully/web

## Android app
Download `app-debug.apk` from the Releases page and install it on an Android phone.

## Checks
    npm run typecheck
    npm test --workspaces --if-present
# LingoWorld – Learn Languages. Explore the World.

React + TypeScript + Tailwind CSS v4. State is persisted in localStorage (`lingoworld.v1`).

Entry: `src/main.tsx` → `src/App.tsx` (sidebar, bottom nav, onboarding, activity overlay, hash routing).
Modules: `pages1` (Home, My Languages, Vocabulary), `pages2` (Grammar, Listening, Speaking), `pages3` (AI Tutor, Quizzes, Statistics, Profile).
Shared: `data.ts` (content), `store.tsx` (state, XP, streaks, badges), `ui.tsx`, `runner.tsx` (quiz/flashcard engines), `activities.tsx`, `tutor.ts` (demo tutor engine).

Offline preview build (no npm install): `node build.mjs` → `dist/index.html`.
Normal development: add `index.html` that loads `/src/main.tsx` and `src/styles.css`, then `npm i && npm run dev`.

The AI Tutor runs in demo mode (scripted replies). Plug a real model into the `TutorEngine` interface in `tutor.ts`.

Legacy, unused files from an earlier iteration: `lib.ts`, `quiz.tsx`, `pages_study.tsx`, `charts.tsx`.

## Install on iPhone / Android (PWA)
Deployed by GitHub Pages (`.github/workflows/pages.yml`). Open the site in Safari, tap Share, then "Add to Home Screen".

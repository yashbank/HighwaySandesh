# Highway Sandesh

Hindi and English news website and admin panel for highwaysandesh.in.

Next.js on Vercel, Supabase for data and logins, Vercel Blob for files.

## What works now (steps 1 to 5)

- Reader site in Hindi (`/`) and English (`/en`): front page, stories, sections, places, videos, search, saved stories
- Stories come from the database. A story with a later time opens by itself, within about a minute
- English text shows only after someone has marked it checked. Until then readers see the Hindi text
- Admin (`/admin`) with owner, editor and reporter logins
- Stories and videos: write, add photos (made smaller before upload), schedule in Indian time, check the English, take down, delete. Reporters send stories; editors and owners publish
- Front page: big stories, order, names and switches of the parts, breaking line, live preview
- Home: scheduled and waiting stories, reads, most read, storage. Storage: remove photos no story uses
- E-paper (`/epaper`): the paper opens and its pages bend and turn, with sound, zoom and past issues
- Admin > E-paper: choose one or many PDFs. The date, year and issue number are read from the page, bank details are covered, and only page pictures are uploaded, never the PDF. Hide more by dragging, then publish or schedule
- Stories from the paper: headlines, text and photos are found on each page. Pick them, or drag around a story, and save them as drafts dated like the paper. The old Hindi fonts (Bhaskar, Patrika, Chanakya family) become real Hindi in `src/lib/pdf/old-font.ts`; the same happens when such text is pasted into a story
- Translation is free and runs inside Chrome on a computer. It always waits for a person to mark it checked
- Info pages (`/info/about` and others). They carry a "sample" mark until the owner ticks "final"
- Theme page: logo, colours, fonts, text size, light or dark, 3D effects, sound. Draft, preview, publish, bring back an earlier look
- Team page: add people, change roles, turn accounts off, give a new password

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in
3. Run every file in `supabase/migrations` in order in the Supabase SQL editor
4. Optional: run the files in `supabase/seed` to fill a test site with stories from one issue and demo videos. Remove them before launch with `delete from stories where origin = 'sample';`
5. `npm run dev`

## First owner

1. In the Supabase SQL editor: `insert into staff_invites (email, role, full_name) values ('name@example.com', 'owner', 'Name');` (email in small letters)
2. In Supabase, Authentication > Users > Add user, with the same email, a strong password and "Auto confirm user" on

Turn off "Allow new users to sign up" in Supabase. An uninvited sign-up gets no rights either way.

## Tests

- `npm run typecheck`, `npm run lint`, `npm test`
- `TEST_DATABASE_URL=... npm test` also checks the database access rules. Use a throw-away database only
- `npm run test:e2e` runs the browser tests against a running site with a throw-away Supabase. Set `PAPER_PDF` to a real issue to test the e-paper too; do not commit the PDF, it prints bank details

## Rules for this project

- The database decides who can do what. Every new table needs row level security and a test
- Colours, fonts and logos come from the theme (`src/lib/theme`), never from a page
- `public/brand` files are kept by browsers for a year. After changing one, raise the number in `brandFile` (`src/lib/theme/settings.ts`)
- Bank details printed in the paper stay hidden in every e-paper image

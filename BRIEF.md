# Kiyon Solutions — Redesign Brief

**Interview:** New interactive design interview completed 2026-12-15; updated with founder portrait and bio supplied by the user.
**Output:** One-page frontend app only (HTML/CSS/JS; no backend). Do not modify portfolio projects.
**Host:** https://chibueze-kingsley.vercel.app

## Visual direction

- Experimental, high-contrast, founder-led.
- Retain Kiyon cream / soil / forest foundations; electric lime is the signature accent.
- Space Grotesk, Manrope, DM Mono.
- Founder photo supplied by the user: `assets/chibueze-kingsley.jpg`.
- Opening hero features a draggable, playable 3D-style target-state demo: a single load moves through dispatch, maintenance, and billing; the compact demo remains docked at the viewport edge throughout the rest of the page. It is subdued, on-brand, and respects reduced-motion preferences.
- Sticky top navigation with reading progress and active section. Motion respects `prefers-reduced-motion`.
- Voice blends plainspoken authority with technical precision.

## Journey and content

Offer → proof → process → founder → contact.

1. Founder-led hero, retaining “Building AI software for logistics operations.” The hero maps one load through dispatch, maintenance, and billing.
2. All public repositories from Chibueze Kingsley’s GitHub, fetched with pagination and cached fallback.
3. Three workflow patterns: dispatch re-keying, maintenance status hand-offs, billing mismatches. No unsupported client-result claims.
4. Method: find friction, set a baseline, build one useful change, show the working.
5. Founder feature with user-provided portrait and copy: enterprise AI for paper-heavy operations; follow one real document end-to-end; identify owners and hand-offs before code; document what software will not fix; fixed-scope workflow audit; weekly Substack method; US/UK operators, freight and wholesale distribution.
6. Free AI readiness scorecard signup and contact CTA.

## Kit signup and contact

- Inline form uses the supplied Kit JS embed (`data-uid="16051170d4"`; associated form ID `8840528`). Kit submits inline; successful response triggers an “Email received” popup.
- User reports handling the no-confirmation setting in Kit.
- Contact address: `chibueze.onyekpere@gmail.com`.

## Project boundary

- GitHub source: `https://api.github.com/users/Chibueze-Wichris/repos?per_page=100&sort=updated`.
- Fallback: rate-con, Venora, FreightAudit, Contract-Soup.
- No repository other than this landing-page repository was edited.

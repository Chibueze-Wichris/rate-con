# Kiyon Solutions — Redesign Brief

**Interview:** New interactive design interview completed 2026-12-15. Replaces the first printed-chapters concept.
**Output:** One-page frontend app only (HTML/CSS/JS; no backend). Do not modify portfolio projects.
**Host:** https://chibueze-kingsley.vercel.app

## Design direction

- Experimental, high-contrast, founder-led.
- Retain Kiyon cream / soil / forest foundations; electric lime is the signature accent.
- Space Grotesk, Manrope, DM Mono.
- No portrait asset. Custom logistics-workflow graphic instead.
- Voice blends plainspoken authority with technical precision.
- Scroll-driven operational story is the signature motion; respect reduced-motion preferences.
- No reference screenshots were provided for this redesign.

## Journey and content

Offer → proof → process → contact.

1. Founder-led hero, retaining “Building AI software for logistics operations.” The hero maps one load through dispatch, maintenance, and billing.
2. All public repositories from Chibueze Kingsley’s GitHub, fetched with pagination and cached fallback.
3. Three workflow patterns: dispatch re-keying, maintenance status hand-offs, billing mismatches. No unsupported client-result claims.
4. Method: find friction, set a baseline, build one useful change, show the working.
5. Free AI readiness scorecard signup: workflow ownership, data / hand-off readiness, and measurable baseline.
6. Contact CTA uses `chibueze.onyekpere@gmail.com`.

## ConvertKit / Kit

- Inline form uses the supplied Kit JS embed (`data-uid="16051170d4"`; associated form ID `8840528`). Kit performs inline AJAX submission; a Kit success response opens a “Email received” popup, keeping visitors on the page.
- The embed's published configuration currently returns a message asking subscribers to confirm by email. This is controlled by Kit account settings and cannot be turned off through the public embed; disable double opt-in / confirmation in Kit to meet the no-confirmation requirement.
- If Kit still returns its confirmation message, the success popup warns that account setting is still enabled rather than falsely promising a completed subscription.

## GitHub and project boundary

- Source: `https://api.github.com/users/Chibueze-Wichris/repos?per_page=100&sort=updated`.
- Fallback: rate-con, Venora, FreightAudit, Contract-Soup.
- No repository other than this landing-page repository was edited.

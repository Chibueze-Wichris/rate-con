# Kiyon Solutions — Redesign Brief

**Interview:** New interactive design interview completed 2026-12-15. This replaces the first printed-chapters concept.
**Output:** One-page frontend app only (HTML/CSS/JS; no backend). Work only in this repository; do not modify portfolio projects.
**Host:** https://chibueze-kingsley.vercel.app

## Design direction

- Experimental, high-contrast, founder-led, and visibly different from the previous warm printed-chapters treatment.
- Retain the Kiyon brand’s cream / soil / forest foundations while introducing electric lime as the signature accent.
- Typography: Space Grotesk, Manrope, and DM Mono.
- No portrait asset. Use a custom, non-photographic logistics workflow graphic instead.
- Voice: blend plainspoken authority with technical precision.
- Motion: immersive but purposeful, with the scroll-driven operational story as the signature moment; keep other movement secondary and respect `prefers-reduced-motion`.
- No design reference screenshots were provided for this redesign.

## Journey and content

**Selected journey:** Offer → proof → process → contact.

1. Founder-led hero with the existing promise: “Building AI software for logistics operations.” The hero visual maps one load through dispatch, maintenance, and billing.
2. All public repositories from Chibueze Kingsley’s GitHub, dynamically fetched with a cached fallback.
3. The three operational workflows: dispatch re-keying, maintenance status hand-offs, and billing mismatches. Treat these as patterns to investigate, not client results.
4. Method: find the friction, set a baseline, build one useful change, show the working.
5. Email signup for a new free **AI readiness scorecard** assessing workflow ownership, data / hand-off readiness, and a measurable baseline.
6. Direct contact CTA.

## Conversion and integration

- Primary conversion: email signup for the AI readiness scorecard via ConvertKit.
- Secondary conversion: contact Chibueze / Kiyon Solutions directly.
- Inline signup plus a once-per-session popup (32 seconds, 55% scroll, or exit intent), dismissible and accessible.
- ConvertKit form ID is not available in the supplied context; `app.js` deliberately remains in demo mode until `YOUR_CONVERTKIT_FORM_ID` is replaced. The form communicates clearly that demo-mode submissions are not sent.

## GitHub and project boundary

- Public portfolio source: `https://api.github.com/users/Chibueze-Wichris/repos?per_page=100&sort=updated`.
- Fallback contains the four previously verified public repositories: rate-con, Venora, FreightAudit, Contract-Soup.
- No repository other than this landing-page repository was edited.

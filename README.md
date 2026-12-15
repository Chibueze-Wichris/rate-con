# Kiyon Solutions — single-page scroll site (frontend only)

On-brand scroll landing page for **Kiyon Solutions** (Chibueze Kingsley), built with the **scroll-craft** skill files (SKILL.md + hero-depth + uniqueness + taste + worlds + devices + feel + approved-collection) and **Kiyon_Brand_Guideline_v2.md**.

**Grammar:** Printed chapters — the page reads like a printed feature. Folio in the margin (chapter number + title updating), hard cuts between grounds, media in its own column with captions, colophon close. No full-bleed scrub hero, no pinned crossfade, no magnetic CTA.

**Journey (proof-first):** Title page → Chapter 01 Build Log / GitHub portfolio → Chapter 02 The Three Leaks → Chapter 03 Method → Chapter 04 AI Audit Leak Playbook → Colophon (Book a call).

**Brand:** Cream #F6EFE4 / Soil #2B2118 / Terracotta #A24726 / Forest #2F4A3A / Ochre #C48A2C · Fraunces + Inter · Warm & grounded calm authority.

## Run it (frontend only, no backend)

```bash
python3 -m http.server 8000 --bind 0.0.0.0
# open http://localhost:8000
```

Files: `index.html` (single page), `style.css`, `app.js`, `assets/*.jpg` (generated logistics environments), `BRIEF.md` (interview brief + feeling curve + peak).

## GitHub portfolio (live + fallback)

Chapter 01 fetches `https://api.github.com/users/Chibueze-Wichris/repos` live. If offline/rate-limited, it renders the cached 4 repos (rate-con, Venora, FreightAudit, Contract-Soup) with working links. To change the user, edit `GITHUB_USER` in `app.js`.

## ConvertKit — AI Audit Leak Playbook (setup required)

The popup + inline form are wired for ConvertKit but ship in **demo mode** until you paste your form ID:

1. In ConvertKit: **Forms → Create form** (name it “AI Audit Leak Playbook”), set the sequence to send the Playbook PDF within 24h.
2. Copy the numeric form ID from the form URL (`.../forms/{FORM_ID}/...`).
3. In `app.js`, replace `YOUR_CONVERTKIT_FORM_ID` with that ID.
4. Popup behaviour (already built): fires once per session after **25s OR 50% scroll OR exit-intent**, dismissible (×, backdrop, Esc), respects reduced-motion, and never re-shows after a successful submit.

Until the ID is pasted, forms show a demo message and the popup still demonstrates the UX. The mailto fallback (`hello@kiyonsolutions.com`) works either way.

## Verify

- Desktop + 375px mobile + `prefers-reduced-motion` (static composition, no parallax).
- Folio updates per chapter; reveals fire once; counts reach 11 / 3 / 6; GitHub fallback renders offline; popup fires once and respects dismiss.
- Contrast: soil/cream ~13.8:1, forest/cream ~8.5:1, terracotta/cream ~5.3:1 (AA). Ochre is decoration only on cream.

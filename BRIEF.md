# Kiyon Solutions — Scrollcraft Brief

**Source:** Interviewed 2026-12-15 (6 interactive questions). Answers below are the user's selections, verbatim where supplied.
**Skill:** scroll-craft (SKILL.md + hero-depth.md + uniqueness.md + taste.md + worlds.md + devices.md + feel.md + approved-collection.md)
**Brand:** Kiyon_Brand_Guideline_v2.md v2.0 (2026-12-06)
**Output:** Single-page frontend app ONLY (static HTML/CSS/JS, no backend). One page, printed-chapters grammar.

## 1. Vibe in 3–5 words
**Selected:** Warm & grounded calm authority
- Brand guide: "Warm and grounded: earthy, human" / "Plainspoken, calm authority, practical and field-tested"
- Palette: Cream #F6EFE4 (60%), Soil #2B2118 (25%), Forest #2F4A3A (10%), Terracotta #A24726 + Ochre #C48A2C (5%)
- Type: Fraunces (headings, semibold) + Inter (body/UI). Fallbacks Georgia / system-ui.
- No blue-neon AI look. No purple gradients. No pure black.

## 2. Scroll journey, section by section (user's words)
**Selected:** Proof-first
> Hero → Build Log / GitHub projects → 3 Leaks → Method → Playbook → Book a call

Mapped to printed chapters:
- **Title page (Hero):** "Building AI software for logistics operations." + promise. Type on paper ground, no media above fold.
- **Chapter 01 — Build Log / Portfolio:** All GitHub projects (live API + static fallback). Proof before pitch.
- **Chapter 02 — The Three Leaks:** Dispatch / Maintenance / Billing. One leak, one role per spread.
- **Chapter 03 — Method:** Process shown first. Baseline → measure → publish. What automation will not fix.
- **Chapter 04 — AI Audit Leak Playbook:** Free lead magnet. Inline ConvertKit form + timed popup.
- **Colophon (Close):** Book a call. Small type, CTA as running text. Peak lives here.

## 3. Energy curve
**Selected:** Steady build, peak at the end
- Title page: calm, still, paper ground. No motion except folio.
- Ch.01 Portfolio: steady, curious — cards arrive one by one.
- Ch.02 Leaks: gentle tension — numbers count up, spreads stay quiet.
- Ch.03 Method: calm confidence — dense asymmetric spreads, receipts.
- Ch.04 Playbook: warm invitation — offer, not pressure.
- Colophon: resolve — everything stops, one line, one next step.

## 4. Feeling curve (one line per chapter: emotion → cause)
- **Title page — Calm recognition:** Their own promise in plain type on cream; nothing moves except the folio chapter mark.
- **Ch.01 — Curiosity → confidence:** Real GitHub cards with language + updated dates; parallax inside the media column only.
- **Ch.02 — Unease → recognition:** Each leak spread names their desk (dispatch / bay / billing) with a counted figure inside prose.
- **Ch.03 — Trust:** Method steps with baselines and math beside numbers; reveal at chapter boundaries, hard cuts between grounds.
- **Ch.04 — Relief:** The Playbook offer in forest ground; one email field, one promise, no gate.
- **Colophon — Resolve:** Small type, CTA as underlined running text; the page ends on a decision, not a button island.

## 5. The ONE moment (peak)
**Peak act:** Colophon
**Sentence a visitor would say to a friend:** "It's the site where you read it like a printed report and the last page just quietly asks you to book the call."
**Tell-someone sentence:** "It's the site where proof comes before the pitch — you scroll chapters like pages and the GitHub build log is Chapter One."

## 6. Signature move
**Selected:** Printed chapters
- Folio in the margin: chapter number + title updating as chapters pass (IntersectionObserver).
- Hard cuts between grounds (cream → soil → forest → cream), never a continuous drift gradient.
- Media sits in its own column with a caption; never bleeds under type.
- Index / contents at the top (clickable chapter list) — a printed feature, not a film.
- No full-bleed scrub hero, no pinned crossfade type acts, no magnetic CTA, no centred hero copy.

## 7. Aesthetic range + hero depth
**Selected:** Premium-minimal + layered hero
- Premium-minimal family, warm-grounded palette, Fraunces display.
- Hero depth adapted to chaptered editorial: title page is type-only above the fold (per grammar). Layered depth lives in Chapter 01's media column: background plate / subject / foreground / atmosphere on independent planes with restrained parallax + pointer response (additive, never required). Headline stays readable; mobile art direction separate (type above subject on phone).
- World: Natural documentary / low-key cinematic photographic (worlds.md #1 + #3 blend): real logistics environments, warm grade, no neon, no clay diorama, no fake people faces.

## 8. Assets
**Selected:** Generate all + live GitHub + timed popup
- No real assets supplied (no headshot, photos, logo/symbol, or screenshots in uploads — only skill files + brand guide).
- Generate photoreal logistics environments (yard, dispatch desk, maintenance bay, billing desk) with verbatim style preamble. No photorealistic fake people faces per brand guide §9.
- GitHub: live fetch `api.github.com/users/Chibueze-Wichris/repos` (4 repos: rate-con, Venora, FreightAudit, Contract-Soup) with static fallback cards if offline/rate-limited. Username inferred from repo `Chibueze-Wichris/rate-con` — user to confirm.
- ConvertKit: popup after ~25s / 50% scroll (once per session, dismissible, reduced-motion safe). Form ID is a clearly-marked placeholder — user replaces with real ConvertKit form ID. Inline Playbook form uses same endpoint. No backend; frontend posts to ConvertKit hosted form.

## Authored silences (not dead scroll)
- Title page: intentionally still — type only, no media, no parallax. Silence is the calm before proof.
- Between chapters: hard-cut intertitles (chapter number + title) with no animation except reveal. Silence is the page turn.
- Colophon: no spotlight, no magnet, no confetti. Silence is resolve.

## Devices (4+ families, never same twice in a row)
- `flow` + `in` (chapter spreads), `reveal` (at boundaries), `parallax` (inside media columns), `count` (figures inside prose), `pan` (Ch.01 portfolio rail, grid on mobile). No `scrub` (grammar bans beyond one chapter; we use zero), no `spotlight`, no `magnet`, no `drift` gradient.

## Conversion
- Primary: Book a call (colophon + folio CTA). Secondary: AI Audit Leak Playbook email capture (inline Ch.04 + timed popup). Both frontend-only; ConvertKit via hosted form POST + fallback mailto link.

## Verification plan
- Desktop + mobile (375px) + reduced-motion states. Folio updates, reveals fire once, counts reach target, GitHub fallback renders offline, popup fires once and respects dismiss, contrast AA (soil/cream 13.8:1, forest/cream 8.5:1, terracotta/cream 5.3:1; ochre decoration only on cream).

# Chibueze Kingsley — Kiyon Solutions

Single-page frontend landing page for Kiyon Solutions, redesigned from the printed-chapters concept into an experimental, founder-led logistics AI site.

**Visual direction:** high-contrast fieldnotes; Kiyon’s cream / soil / forest identity with an electric lime accent; Space Grotesk, Manrope, and DM Mono; no founder portrait. The hero uses a custom workflow map and the three operational hand-offs become the scroll-led visual story.

**Journey:** Offer → open GitHub build log → dispatch / maintenance / billing workflows → measurement method → free AI readiness scorecard → contact.

**Scope:** Static HTML/CSS/JS only; no app backend. Portfolio cards fetch all public repositories from `Chibueze-Wichris` and fall back to a cached list of four known repos. No other portfolio project repository was changed.

## Run locally

```bash
python3 -m http.server 8000 --bind 0.0.0.0
# open http://localhost:8000
```

## GitHub portfolio

`app.js` requests `https://api.github.com/users/Chibueze-Wichris/repos?per_page=100&sort=updated`. It renders each public repository returned by the API; if GitHub is unavailable, four known repositories render with working links. Update `GITHUB_USER` and the fallback list in `app.js` only if the account changes.

## ConvertKit setup required

The inline signup and once-per-session email popup are wired to ConvertKit, but remain in demo mode until the real form ID is configured.

1. Create or select a ConvertKit form for the **AI readiness scorecard**.
2. Copy its form ID.
3. Replace `YOUR_CONVERTKIT_FORM_ID` in `app.js`.
4. Confirm the form delivers the scorecard and the consent language matches the desired newsletter settings.

The popup can appear after 32 seconds, at 55% scroll, or on exit intent; it can be dismissed with the close button, backdrop, or Escape. A successful signup suppresses another popup for the session. The form explicitly says the email has not been sent while the ID is still a placeholder.

## Hosting

Production URL: **https://chibueze-kingsley.vercel.app**

The site is a frontend-only Vercel deployment. Email capture requires the ConvertKit form ID described above.

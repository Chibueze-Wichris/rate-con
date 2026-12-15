# Chibueze Kingsley — Kiyon Solutions

Single-page frontend landing page for Kiyon Solutions. The experimental founder-led design uses Kiyon’s cream / soil / forest foundations with electric lime, a custom logistics workflow graphic, and a draggable, playable 3D-style logistics workflow scene that starts in the hero and docks visibly at the edge while visitors explore the rest of the page.

**Journey:** Offer → all public GitHub projects → operational workflows → method → founder story → free AI readiness scorecard → contact.

**Scope:** Static HTML/CSS/JS only; no app backend. Portfolio cards fetch every public repository from `Chibueze-Wichris` with pagination and use a cached fallback if GitHub is unavailable. No other portfolio project repository was changed.

## Run locally

```bash
python3 -m http.server 8000 --bind 0.0.0.0
# open http://localhost:8000
```

## Founder portrait and bio

The founder section uses the supplied portrait at `assets/chibueze-kingsley.jpg` and the supplied description. The image is an original user-provided asset.

## GitHub portfolio

`app.js` requests `https://api.github.com/users/Chibueze-Wichris/repos?per_page=100&sort=updated`, paginating through every public repository returned. If GitHub is unavailable, four known repositories render with working links.

## Kit signup

The inline scorecard form uses the supplied Kit JavaScript embed (UID `16051170d4`, form ID `8840528`). Kit handles the submission inline; after a successful response the site opens an **Email received** popup without navigating away. The user has handled Kit's confirmation settings.

Contact links use `chibueze.onyekpere@gmail.com`.

## Hosting

Production URL: **https://chibueze-kingsley.vercel.app**

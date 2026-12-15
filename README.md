# Chibueze Kingsley — Kiyon Solutions

Single-page frontend landing page for Kiyon Solutions. The visual direction is experimental, founder-led, and high-contrast: Kiyon cream / soil / forest with electric lime, a custom logistics workflow graphic, and a scroll-led story through dispatch, maintenance, and billing.

**Journey:** Offer → all public GitHub projects → operational workflows → measurement method → free AI readiness scorecard → contact.

**Scope:** Static HTML/CSS/JS only; no app backend. Portfolio cards fetch all public repositories from `Chibueze-Wichris` (with pagination) and use a cached fallback if GitHub is unavailable. No other portfolio project repository was changed.

## Run locally

```bash
python3 -m http.server 8000 --bind 0.0.0.0
# open http://localhost:8000
```

## GitHub portfolio

`app.js` requests `https://api.github.com/users/Chibueze-Wichris/repos?per_page=100&sort=updated`, paginating through every public repo returned. If GitHub is unavailable, four known repositories render with working links.

## ConvertKit / Kit signup

The inline scorecard form uses the supplied Kit JavaScript embed (UID `16051170d4`, form ID `8840528`). Kit handles the AJAX form submission in place; the site watches for Kit's success response and displays an **Email received** popup without navigating away. Contact links use `chibueze.onyekpere@gmail.com`.

**Account-side double opt-in remains to be disabled in Kit.** The supplied public embed currently includes the success message “Now check your email to confirm your subscription.” That indicates the form is configured to request email confirmation. The embed can’t change that account-level setting; switch off the confirmation/incentive email for this Kit form if subscribers should be added without confirming. Until then, the site will accurately explain the confirmation requirement in the success popup if Kit returns that message.

## Hosting

Production URL: **https://chibueze-kingsley.vercel.app**

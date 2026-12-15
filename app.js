/* Kiyon Solutions — frontend app ONLY (no backend).
   Folio, reveals, counts, parallax, live GitHub portfolio, ConvertKit popup. */

(function () {
  "use strict";

  /* ===== ConvertKit config — REPLACE with your real form ID =====
     ConvertKit hosted form: https://app.convertkit.com/forms/{FORM_ID}/subscriptions
     Create the form in ConvertKit (Forms → Create form), copy the numeric ID.
     Until then the forms run in demo mode (success message + mailto fallback). */
  var CONVERTKIT_FORM_ID = "YOUR_CONVERTKIT_FORM_ID";
  var CONVERTKIT_ENDPOINT = "https://app.convertkit.com/forms/" + CONVERTKIT_FORM_ID + "/subscriptions";

  var GITHUB_USER = "Chibueze-Wichris";
  var GITHUB_API = "https://api.github.com/users/" + GITHUB_USER + "/repos?per_page=100&sort=updated";

  var FALLBACK_REPOS = [
    { name: "rate-con", html_url: "https://github.com/Chibueze-Wichris/rate-con", description: "", language: null, stargazers_count: 0, updated_at: null },
    { name: "Venora", html_url: "https://github.com/Chibueze-Wichris/Venora", description: "", language: "TypeScript", stargazers_count: 0, updated_at: null },
    { name: "FreightAudit", html_url: "https://github.com/Chibueze-Wichris/FreightAudit", description: "", language: "Python", stargazers_count: 0, updated_at: null },
    { name: "Contract-Soup", html_url: "https://github.com/Chibueze-Wichris/Contract-Soup", description: "", language: "TypeScript", stargazers_count: 0, updated_at: null }
  ];

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ===== Folio: chapter number + title updating as chapters pass ===== */
  var folioNum = document.getElementById("folioNum");
  var folioTitle = document.getElementById("folioTitle");
  var chapters = Array.prototype.slice.call(document.querySelectorAll("[data-chapter]"));
  if ("IntersectionObserver" in window && chapters.length) {
    var folioObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          folioNum.textContent = entry.target.getAttribute("data-chapter-num") || "";
          folioTitle.textContent = entry.target.getAttribute("data-chapter") || "";
        }
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    chapters.forEach(function (el) { folioObs.observe(el); });
  }

  /* ===== Reveal + in (flow device) ===== */
  var revealEls = document.querySelectorAll("[data-in], [data-reveal]");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    revealEls.forEach(function (el) { revealObs.observe(el); });
  }

  /* ===== Count figures inside prose ===== */
  var counters = document.querySelectorAll("[data-count]");
  function animateCount(el) {
    var target = parseInt(el.getAttribute("data-count"), 10) || 0;
    if (reducedMotion) { el.textContent = String(target); return; }
    var start = null, dur = 900;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      el.textContent = String(Math.round(target * p));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window && counters.length) {
    var countObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animateCount(entry.target);
          countObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { countObs.observe(el); });
  } else {
    counters.forEach(animateCount);
  }

  /* ===== Parallax inside media columns only (hero-depth, restrained) ===== */
  var scenes = document.querySelectorAll("[data-parallax-scene]");
  var parallaxImgs = document.querySelectorAll("[data-parallax]");
  if (!reducedMotion && scenes.length) {
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var vh = window.innerHeight || 800;
        scenes.forEach(function (scene) {
          var r = scene.getBoundingClientRect();
          if (r.bottom < 0 || r.top > vh) return;
          var p = (r.top + r.height / 2 - vh / 2) / vh; // -0.5..0.5
          scene.style.setProperty("--px", String(-p * 2));
          scene.style.setProperty("--py", String(p * 1.2));
        });
        parallaxImgs.forEach(function (img) {
          var r = img.getBoundingClientRect();
          if (r.bottom < 0 || r.top > vh) return;
          var p = (r.top + r.height / 2 - vh / 2) / vh;
          img.style.transform = "translateY(" + (p * -14) + "px) scale(1.05)";
        });
        ticking = false;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    /* Subtle pointer response — additive only, never required */
    var finePointer = window.matchMedia("(pointer: fine)").matches;
    if (finePointer) {
      scenes.forEach(function (scene) {
        scene.addEventListener("pointermove", function (e) {
          var r = scene.getBoundingClientRect();
          var x = ((e.clientX - r.left) / r.width - 0.5) * 2;
          var y = ((e.clientY - r.top) / r.height - 0.5) * 2;
          scene.style.setProperty("--px", String(x * 0.6));
          scene.style.setProperty("--py", String(y * 0.4));
        });
        scene.addEventListener("pointerleave", function () {
          scene.style.setProperty("--px", "0");
          scene.style.setProperty("--py", "0");
        });
      });
    }
  }

  /* ===== GitHub portfolio: live API + static fallback ===== */
  var rail = document.getElementById("ghRail");
  var ghStatus = document.getElementById("ghStatus");

  function repoCard(repo) {
    var card = document.createElement("article");
    card.className = "repo-card";
    var desc = (repo.description || "").trim() || "No description yet — open the repo to see the build.";
    var lang = repo.language ? '<span>' + escapeHtml(repo.language) + '</span>' : "";
    var stars = '<span>★ ' + (repo.stargazers_count || 0) + '</span>';
    var updated = repo.updated_at ? '<span>Updated ' + escapeHtml(repo.updated_at.slice(0, 10)) + '</span>' : "";
    card.innerHTML =
      '<h3><a href="' + escapeAttr(repo.html_url) + '" rel="noopener" target="_blank">' + escapeHtml(repo.name) + '</a></h3>' +
      '<p>' + escapeHtml(desc) + '</p>' +
      '<div class="repo-card__meta">' + lang + stars + updated + '</div>' +
      '<a class="repo-card__link" href="' + escapeAttr(repo.html_url) + '" rel="noopener" target="_blank">View on GitHub →</a>';
    return card;
  }

  function renderRepos(repos, live) {
    if (!rail) return;
    rail.innerHTML = "";
    repos.forEach(function (repo) { rail.appendChild(repoCard(repo)); });
    if (ghStatus) {
      ghStatus.textContent = live
        ? "Live from GitHub — " + repos.length + " public repos."
        : "Cached list — " + repos.length + " repos. Live fetch unavailable; links still work.";
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function escapeAttr(s) { return escapeHtml(s); }

  if (rail) {
    fetch(GITHUB_API, { headers: { "Accept": "application/vnd.github+json" } })
      .then(function (res) {
        if (!res.ok) throw new Error("GitHub API " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (Array.isArray(data) && data.length) renderRepos(data, true);
        else renderRepos(FALLBACK_REPOS, false);
      })
      .catch(function () { renderRepos(FALLBACK_REPOS, false); });
  }

  /* ===== ConvertKit forms (inline + popup share the handler) ===== */
  function setStatus(form, msg, ok) {
    var status = form.querySelector(".lead-form__status");
    if (!status) return;
    status.textContent = msg;
    status.className = "lead-form__status " + (ok ? "is-ok" : "is-err");
  }

  function handleForm(form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = form.querySelector('input[name="email"]');
      var email = (input.value || "").trim();
      var btn = form.querySelector("button[type=submit]");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setStatus(form, "Enter a valid work email.", false);
        input.focus();
        return;
      }
      if (CONVERTKIT_FORM_ID === "YOUR_CONVERTKIT_FORM_ID") {
        /* Demo mode until real form ID is pasted in app.js */
        setStatus(form, "Demo mode: paste your ConvertKit form ID in app.js, then this sends for real. Your email was not sent.", false);
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
      fetch(CONVERTKIT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
        body: new URLSearchParams({ email: email })
      })
        .then(function (res) {
          if (!res.ok) throw new Error("ConvertKit " + res.status);
          setStatus(form, "Done — the Playbook is on its way to " + email + ".", true);
          form.reset();
          if (btn) { btn.disabled = false; btn.textContent = "Send me the Playbook"; }
          closePopup();
          try { sessionStorage.setItem("kiyon-playbook-done", "1"); } catch (err) {}
        })
        .catch(function () {
          setStatus(form, "Could not reach ConvertKit. Email hello@kiyonsolutions.com and I will send it.", false);
          if (btn) { btn.disabled = false; btn.textContent = "Send me the Playbook"; }
        });
    });
  }
  document.querySelectorAll("[data-convertkit-form]").forEach(handleForm);

  /* ===== Popup: 25s / 50% scroll / exit-intent, once per session ===== */
  var popup = document.getElementById("popup");
  var popupShown = false;
  var dismissed = false;
  try { dismissed = sessionStorage.getItem("kiyon-popup-dismissed") === "1"; } catch (err) {}
  try { popupShown = sessionStorage.getItem("kiyon-playbook-done") === "1"; } catch (err) {}

  function openPopup() {
    if (!popup || popupShown || dismissed || !popup.hidden) return;
    popupShown = true;
    popup.hidden = false;
    var input = popup.querySelector('input[name="email"]');
    if (input) input.focus();
    document.body.style.overflow = "hidden";
  }
  function closePopup() {
    if (!popup) return;
    popup.hidden = true;
    document.body.style.overflow = "";
    try { sessionStorage.setItem("kiyon-popup-dismissed", "1"); } catch (err) {}
  }

  if (popup) {
    popup.querySelectorAll("[data-popup-close]").forEach(function (el) {
      el.addEventListener("click", closePopup);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !popup.hidden) closePopup();
    });

    if (!dismissed && !popupShown) {
      /* Timer: 25s */
      setTimeout(openPopup, 25000);
      /* Scroll depth: 50% */
      var scrollFired = false;
      window.addEventListener("scroll", function () {
        if (scrollFired) return;
        var h = document.documentElement;
        var max = h.scrollHeight - h.clientHeight;
        if (max > 0 && (h.scrollTop / max) >= 0.5) {
          scrollFired = true;
          openPopup();
        }
      }, { passive: true });
      /* Exit-intent (desktop only) */
      document.addEventListener("mouseout", function (e) {
        if (!e.relatedTarget && e.clientY < 8) openPopup();
      });
    }
  }

  /* ===== Footer year ===== */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();

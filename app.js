/* Kiyon Solutions — interactive frontend only; ConvertKit ID is configured below. */
(function () {
  'use strict';

  var CONVERTKIT_FORM_ID = 'YOUR_CONVERTKIT_FORM_ID';
  var CONVERTKIT_ENDPOINT = 'https://app.convertkit.com/forms/' + CONVERTKIT_FORM_ID + '/subscriptions';
  var GITHUB_USER = 'Chibueze-Wichris';
  var GITHUB_API = 'https://api.github.com/users/' + GITHUB_USER + '/repos?per_page=100&sort=updated';
  var FALLBACK_REPOS = [
    { name: 'rate-con', html_url: 'https://github.com/Chibueze-Wichris/rate-con', description: 'Kiyon Solutions — logistics operations software.', language: 'HTML', stargazers_count: 0, updated_at: null },
    { name: 'Venora', html_url: 'https://github.com/Chibueze-Wichris/Venora', description: 'Open the repository to explore the latest build.', language: 'TypeScript', stargazers_count: 0, updated_at: null },
    { name: 'FreightAudit', html_url: 'https://github.com/Chibueze-Wichris/FreightAudit', description: 'Open the repository to explore the latest build.', language: 'Python', stargazers_count: 0, updated_at: null },
    { name: 'Contract-Soup', html_url: 'https://github.com/Chibueze-Wichris/Contract-Soup', description: 'Open the repository to explore the latest build.', language: 'TypeScript', stargazers_count: 0, updated_at: null }
  ];
  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var popup = document.getElementById('popup');
  var popupWasShown = false;
  var popupDismissed = false;
  try {
    popupDismissed = sessionStorage.getItem('kiyon-scorecard-dismissed') === '1';
    popupWasShown = sessionStorage.getItem('kiyon-scorecard-sent') === '1';
  } catch (error) {}

  // Reveal sections as they enter the reading column; reduced-motion users see all content immediately.
  var revealNodes = document.querySelectorAll('.reveal');
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealNodes.forEach(function (node) { node.classList.add('is-visible'); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    revealNodes.forEach(function (node) { revealObserver.observe(node); });
  }

  // Scroll-linked operational story: each leak becomes the active hand-off as it reaches the reader.
  var leakCards = document.querySelectorAll('[data-leak]');
  var systemsSection = document.querySelector('.systems');
  if ('IntersectionObserver' in window && leakCards.length) {
    var leakObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        leakCards.forEach(function (card) { card.classList.toggle('is-active', card === entry.target); });
        if (systemsSection) systemsSection.setAttribute('data-active-leak', entry.target.getAttribute('data-leak'));
      });
    }, { threshold: 0.48, rootMargin: '-10% 0px -18% 0px' });
    leakCards.forEach(function (card) { leakObserver.observe(card); });
  }

  // Render every public repository from the user's GitHub account. Fallback cards remain linkable offline.
  var projectBoard = document.getElementById('ghRail');
  var githubStatus = document.getElementById('ghStatus');
  function formatDate(date) {
    if (!date) return '';
    return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short' }).format(new Date(date));
  }
  function createProjectCard(repo, index) {
    var article = document.createElement('article');
    article.className = 'project-card reveal is-visible';
    var top = document.createElement('div');
    top.className = 'project-card__top';
    var number = document.createElement('span');
    number.className = 'project-card__index';
    number.textContent = String(index + 1).padStart(2, '0');
    var metadata = document.createElement('span');
    metadata.textContent = repo.fork ? 'FORK' : 'PUBLIC REPOSITORY';
    top.append(number, metadata);

    var title = document.createElement('h3');
    var titleLink = document.createElement('a');
    titleLink.href = repo.html_url;
    titleLink.target = '_blank';
    titleLink.rel = 'noopener noreferrer';
    titleLink.textContent = repo.name;
    title.appendChild(titleLink);

    var description = document.createElement('p');
    description.className = 'project-card__desc';
    description.textContent = (repo.description || '').trim() || 'Open the repository to explore the latest build.';

    var bottom = document.createElement('div');
    bottom.className = 'project-card__bottom';
    var tags = document.createElement('div');
    tags.className = 'project-tags';
    if (repo.language) {
      var language = document.createElement('span');
      language.textContent = repo.language;
      tags.appendChild(language);
    }
    if (typeof repo.stargazers_count === 'number') {
      var stars = document.createElement('span');
      stars.textContent = '★ ' + repo.stargazers_count;
      tags.appendChild(stars);
    }
    if (repo.updated_at) {
      var updated = document.createElement('span');
      updated.textContent = 'Updated ' + formatDate(repo.updated_at);
      tags.appendChild(updated);
    }
    var openLink = document.createElement('a');
    openLink.className = 'project-card__link';
    openLink.href = repo.html_url;
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.textContent = 'OPEN REPO ↗';
    bottom.append(tags, openLink);
    article.append(top, title, description, bottom);
    return article;
  }
  function renderProjects(repos, isLive) {
    if (!projectBoard) return;
    projectBoard.replaceChildren();
    repos.forEach(function (repo, index) { projectBoard.appendChild(createProjectCard(repo, index)); });
    if (githubStatus) {
      githubStatus.textContent = isLive
        ? repos.length + ' public repositories · live from GitHub'
        : repos.length + ' repositories · cached list, live links';
    }
  }
  function fetchAllPublicRepos() {
    var all = [];
    var page = 1;
    function nextPage() {
      return fetch(GITHUB_API + '&page=' + page, { headers: { Accept: 'application/vnd.github+json' } })
        .then(function (response) {
          if (!response.ok) throw new Error('GitHub API returned ' + response.status);
          return response.json();
        })
        .then(function (repos) {
          if (!Array.isArray(repos)) throw new Error('Unexpected GitHub response');
          all = all.concat(repos);
          if (repos.length === 100) { page += 1; return nextPage(); }
          return all;
        });
    }
    return nextPage();
  }
  if (projectBoard) {
    fetchAllPublicRepos()
      .then(function (data) {
        if (!data.length) throw new Error('No public repositories returned');
        data.sort(function (a, b) { return new Date(b.updated_at || 0) - new Date(a.updated_at || 0); });
        renderProjects(data, true);
      })
      .catch(function () { renderProjects(FALLBACK_REPOS, false); });
  }

  function setFormStatus(form, message, success) {
    var status = form.querySelector('.lead-form__status');
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('is-ok', Boolean(success));
    status.classList.toggle('is-err', !success);
  }
  function handleLeadForm(form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var input = form.querySelector('input[name="email"]');
      var email = input ? input.value.trim() : '';
      var button = form.querySelector('button[type="submit"]');
      if (!input || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFormStatus(form, 'Enter a valid email address to receive the scorecard.', false);
        if (input) input.focus();
        return;
      }
      if (CONVERTKIT_FORM_ID === 'YOUR_CONVERTKIT_FORM_ID') {
        setFormStatus(form, 'Signup is not active yet: add your ConvertKit form ID to app.js. Your email has not been sent.', false);
        return;
      }
      if (button) button.disabled = true;
      fetch(CONVERTKIT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams({ email: email })
      }).then(function (response) {
        if (!response.ok) throw new Error('ConvertKit returned ' + response.status);
        setFormStatus(form, 'You’re on the list — check your inbox for the scorecard.', true);
        form.reset();
        if (button) button.disabled = false;
        try { sessionStorage.setItem('kiyon-scorecard-sent', '1'); } catch (error) {}
        closePopup(false);
      }).catch(function () {
        setFormStatus(form, 'Could not reach ConvertKit. Please try again or email hello@kiyonsolutions.com.', false);
        if (button) button.disabled = false;
      });
    });
  }
  document.querySelectorAll('[data-convertkit-form]').forEach(handleLeadForm);

  function openPopup() {
    if (!popup || popupWasShown || popupDismissed || !popup.hidden) return;
    popupWasShown = true;
    popup.hidden = false;
    document.body.style.overflow = 'hidden';
    var input = popup.querySelector('input[name="email"]');
    if (input) window.setTimeout(function () { input.focus(); }, 30);
  }
  function closePopup(markDismissed) {
    if (!popup || popup.hidden) return;
    popup.hidden = true;
    document.body.style.overflow = '';
    if (markDismissed !== false) {
      popupDismissed = true;
      try { sessionStorage.setItem('kiyon-scorecard-dismissed', '1'); } catch (error) {}
    }
  }
  if (popup) {
    popup.querySelectorAll('[data-popup-close]').forEach(function (button) {
      button.addEventListener('click', function () { closePopup(true); });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !popup.hidden) closePopup(true);
      if (event.key === 'Tab' && !popup.hidden) {
        var focusables = popup.querySelectorAll('a[href],button:not([disabled]),input:not([disabled])');
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    if (!popupDismissed && !popupWasShown) {
      window.setTimeout(openPopup, 32000);
      var scrollTriggered = false;
      window.addEventListener('scroll', function () {
        if (scrollTriggered) return;
        var root = document.documentElement;
        var range = root.scrollHeight - root.clientHeight;
        if (range > 0 && root.scrollTop / range > 0.55) {
          scrollTriggered = true;
          openPopup();
        }
      }, { passive: true });
      document.addEventListener('mouseout', function (event) {
        if (event.clientY <= 0 && !event.relatedTarget) openPopup();
      });
    }
  }

  var menuButton = document.querySelector('.menu-toggle');
  var mobileNav = document.getElementById('mobile-nav');
  if (menuButton && mobileNav) {
    menuButton.addEventListener('click', function () {
      var expanded = menuButton.getAttribute('aria-expanded') === 'true';
      menuButton.setAttribute('aria-expanded', String(!expanded));
      menuButton.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');
      mobileNav.hidden = expanded;
      document.body.classList.toggle('menu-open', !expanded);
    });
    mobileNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        mobileNav.hidden = true;
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.setAttribute('aria-label', 'Open navigation');
        document.body.classList.remove('menu-open');
      });
    });
  }

  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();

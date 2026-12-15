/* Kiyon Solutions — frontend-only interactions. ConvertKit embed handles form submission. */
(function () {
  'use strict';

  var GITHUB_USER = 'Chibueze-Wichris';
  var GITHUB_API = 'https://api.github.com/users/' + GITHUB_USER + '/repos?per_page=100&sort=updated';
  var FALLBACK_REPOS = [
    { name: 'rate-con', html_url: 'https://github.com/Chibueze-Wichris/rate-con', description: 'Kiyon Solutions — logistics operations software.', language: 'HTML', stargazers_count: 0, updated_at: null },
    { name: 'Venora', html_url: 'https://github.com/Chibueze-Wichris/Venora', description: 'Open the repository to explore the latest build.', language: 'TypeScript', stargazers_count: 0, updated_at: null },
    { name: 'FreightAudit', html_url: 'https://github.com/Chibueze-Wichris/FreightAudit', description: 'Open the repository to explore the latest build.', language: 'Python', stargazers_count: 0, updated_at: null },
    { name: 'Contract-Soup', html_url: 'https://github.com/Chibueze-Wichris/Contract-Soup', description: 'Open the repository to explore the latest build.', language: 'TypeScript', stargazers_count: 0, updated_at: null }
  ];
  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  // Scroll-linked operational story: each leak becomes active as it reaches the reading column.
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

  // The page behaves like a sequence of app screens: a persistent progress line, active nav state,
  // and ambient section fields that shift with scroll position.
  var ambientSections = Array.prototype.slice.call(document.querySelectorAll('.ambient-section'));
  var progressFill = document.getElementById('progressFill');
  var scrollFrame = false;
  function updateScrollScene() {
    scrollFrame = false;
    var doc = document.documentElement;
    var range = doc.scrollHeight - doc.clientHeight;
    if (progressFill) progressFill.style.transform = 'scaleX(' + (range > 0 ? Math.min(1, Math.max(0, doc.scrollTop / range)) : 0) + ')';
    if (prefersReducedMotion) return;
    var viewport = window.innerHeight || 800;
    ambientSections.forEach(function (section) {
      var rect = section.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > viewport) return;
      var progress = Math.min(1, Math.max(0, (viewport - rect.top) / (viewport + rect.height)));
      section.style.setProperty('--ambient-shift', ((progress - 0.5) * 34).toFixed(1) + '%');
    });
  }
  function requestScrollScene() {
    if (scrollFrame) return;
    scrollFrame = true;
    window.requestAnimationFrame(updateScrollScene);
  }
  window.addEventListener('scroll', requestScrollScene, { passive: true });
  window.addEventListener('resize', requestScrollScene);
  requestScrollScene();
  if ('IntersectionObserver' in window && ambientSections.length) {
    var screenObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        ambientSections.forEach(function (section) { section.classList.toggle('screen-active', section === entry.target); });
        var currentId = entry.target.id;
        document.querySelectorAll('.topnav a[href^="#"]').forEach(function (link) {
          var active = currentId && link.getAttribute('href') === '#' + currentId;
          link.classList.toggle('is-active', Boolean(active));
          if (active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { threshold: 0.01, rootMargin: '-42% 0px -48% 0px' });
    ambientSections.forEach(function (section) { screenObserver.observe(section); });
  }

  // Render every public repository from the user's GitHub account; cache a short list for API failures.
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
    fetchAllPublicRepos().then(function (repos) {
      if (!repos.length) throw new Error('No public repositories returned');
      repos.sort(function (a, b) { return new Date(b.updated_at || 0) - new Date(a.updated_at || 0); });
      renderProjects(repos, true);
    }).catch(function () { renderProjects(FALLBACK_REPOS, false); });
  }

  // Kit's JavaScript embed submits inline and handles server responses without navigating away.
  // Observe the embed's generated form, tune its copy to this scorecard, and show the requested success popup.
  var successPopup = document.getElementById('successPopup');
  var successWasShown = false;
  var lastFocus = null;
  var watchedKitForms = new WeakSet();
  function openSuccessPopup() {
    if (!successPopup || successWasShown || !successPopup.hidden) return;
    successWasShown = true;
    lastFocus = document.activeElement;
    successPopup.hidden = false;
    document.body.style.overflow = 'hidden';
    var closeButton = successPopup.querySelector('[data-success-close]');
    if (closeButton) window.setTimeout(function () { closeButton.focus(); }, 20);
  }
  function closeSuccessPopup() {
    if (!successPopup || successPopup.hidden) return;
    successPopup.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }
  function customizeKitForm(form) {
    if (watchedKitForms.has(form)) return;
    watchedKitForms.add(form);
    var emailInput = form.querySelector('input[name="email_address"], input[type="email"], input[type="text"]');
    if (emailInput) {
      emailInput.type = 'email';
      emailInput.placeholder = 'Work email';
      emailInput.setAttribute('aria-label', 'Work email');
      emailInput.setAttribute('autocomplete', 'email');
      emailInput.required = true;
    }
    var heading = form.querySelector('.formkit-header h2');
    if (heading) heading.textContent = 'Get the free AI readiness scorecard';
    var submitLabel = form.querySelector('.formkit-submit span');
    if (submitLabel) submitLabel.textContent = 'Get my scorecard';
    var disclaimer = form.querySelector('.formkit-disclaimer');
    if (disclaimer) disclaimer.textContent = 'No spam. Unsubscribe whenever you like.';

    var formObserver = new MutationObserver(function () {
      var success = form.querySelector('.formkit-alert-success, [data-element="success"]');
      if (success && success.textContent.trim()) {
        openSuccessPopup();
      }
    });
    formObserver.observe(form, { childList: true, characterData: true, subtree: true, attributes: true });
  }
  function scanKitForms() {
    document.querySelectorAll('.formkit-form[data-uid="16051170d4"]').forEach(customizeKitForm);
  }
  scanKitForms();
  var kitObserver = new MutationObserver(scanKitForms);
  kitObserver.observe(document.documentElement, { childList: true, subtree: true });

  if (successPopup) {
    successPopup.querySelectorAll('[data-success-close]').forEach(function (button) {
      button.addEventListener('click', closeSuccessPopup);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !successPopup.hidden) closeSuccessPopup();
      if (event.key === 'Tab' && !successPopup.hidden) {
        var focusables = successPopup.querySelectorAll('button:not([disabled]),a[href]');
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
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

  // Interactive CSS 3D workflow model: route progress, replay/pause, drag-to-tilt, and a persistent dock.
  var demo = document.getElementById('workflowDemo');
  var demoSlot = document.getElementById('workflowDemoSlot');
  var demoScene = document.getElementById('demoScene');
  var demoCourier = document.getElementById('demoCourier');
  var demoPlay = document.getElementById('demoPlay');
  var demoReplay = document.getElementById('demoReplay');
  var demoCards = Array.prototype.slice.call(document.querySelectorAll('.demo-card'));
  if (demo && demoScene && demoCourier) {
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var demoProgress = 0;
    var demoPlaying = !reduced;
    var demoLastTime = 0;
    var demoLength = 0;
    var routePath = demoScene.querySelector('.demo-route__track');
    var demoFrame = 0;
    var dragState = null;
    var demoHero = document.querySelector('.hero');
    function updateDemoControl() {
      if (!demoPlay) return;
      demoPlay.setAttribute('aria-pressed', String(demoPlaying));
      demoPlay.setAttribute('aria-label', demoPlaying ? 'Pause workflow animation' : 'Play workflow animation');
      var icon = demoPlay.querySelector('.demo-play__icon');
      var label = demoPlay.querySelector('.demo-play__label');
      if (icon) icon.textContent = demoPlaying ? 'Ⅱ' : '▶';
      if (label) label.textContent = demoPlaying ? 'Pause' : 'Play';
    }
    function drawDemoProgress() {
      if (!routePath || !demoLength) return;
      var point = routePath.getPointAtLength(demoLength * demoProgress);
      demoCourier.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
      var activeStop = demoProgress < 0.34 ? 0 : (demoProgress < 0.68 ? 1 : 2);
      demoCards.forEach(function (card, index) {
        card.classList.toggle('is-current', index === activeStop);
        card.classList.toggle('is-complete', index < activeStop || (demoProgress >= 0.985 && index === 2));
      });
      demoScene.style.setProperty('--demo-progress', String(demoProgress));
    }
    function animateDemo(time) {
      demoFrame = 0;
      if (document.hidden) return;
      if (demoPlaying) {
        if (demoLastTime) demoProgress = (demoProgress + (time - demoLastTime) / 13000) % 1;
        demoLastTime = time;
      } else demoLastTime = 0;
      drawDemoProgress();
      if (demoPlaying) demoFrame = window.requestAnimationFrame(animateDemo);
    }
    function setDemoPlaying(playing) {
      demoPlaying = Boolean(playing);
      updateDemoControl();
      if (demoFrame) window.cancelAnimationFrame(demoFrame);
      demoLastTime = 0;
      if (demoPlaying) demoFrame = window.requestAnimationFrame(animateDemo);
      else { demoFrame = 0; drawDemoProgress(); }
    }
    function resizeDemo() {
      demoLength = routePath ? routePath.getTotalLength() : 0;
      drawDemoProgress();
    }
    function dockDemo() {
      if (!demoHero || !demoSlot) return;
      var shouldDock = demoHero.getBoundingClientRect().bottom < 110;
      if (shouldDock && demo.parentNode !== document.body) {
        demoSlot.style.height = demo.offsetHeight + 'px';
        document.body.appendChild(demo);
      } else if (!shouldDock && demo.parentNode === document.body) {
        demoSlot.appendChild(demo);
        demoSlot.style.height = '';
      }
      demo.classList.toggle('is-docked', shouldDock);
    }
    if (demoPlay) demoPlay.addEventListener('click', function () { setDemoPlaying(!demoPlaying); });
    if (demoReplay) demoReplay.addEventListener('click', function () { demoProgress = 0; drawDemoProgress(); setDemoPlaying(true); });
    demoScene.addEventListener('pointerdown', function (event) {
      if (event.target.closest('button')) return;
      dragState = { x: event.clientX, y: event.clientY, rx: Number(demoScene.dataset.rx || 0), ry: Number(demoScene.dataset.ry || 0), pointer: event.pointerId };
      demoScene.setPointerCapture(event.pointerId);
      demoScene.classList.add('is-dragging');
    });
    demoScene.addEventListener('pointermove', function (event) {
      if (!dragState || dragState.pointer !== event.pointerId) return;
      var ry = Math.max(-12, Math.min(12, dragState.ry + (event.clientX - dragState.x) * 0.045));
      var rx = Math.max(-8, Math.min(8, dragState.rx - (event.clientY - dragState.y) * 0.035));
      demoScene.dataset.rx = rx.toFixed(2);
      demoScene.dataset.ry = ry.toFixed(2);
      demoScene.style.setProperty('--tilt-x', rx.toFixed(2) + 'deg');
      demoScene.style.setProperty('--tilt-y', ry.toFixed(2) + 'deg');
    });
    function releaseDemoDrag(event) {
      if (!dragState || (event && dragState.pointer !== event.pointerId)) return;
      dragState = null;
      demoScene.classList.remove('is-dragging');
    }
    demoScene.addEventListener('pointerup', releaseDemoDrag);
    demoScene.addEventListener('pointercancel', releaseDemoDrag);
    demoScene.addEventListener('keydown', function (event) {
      if (event.key === ' ' || event.key === 'Enter') {
        if (event.target === demoScene) { event.preventDefault(); setDemoPlaying(!demoPlaying); }
      }
      if (event.key === 'ArrowLeft') { demoProgress = Math.max(0, demoProgress - 0.06); drawDemoProgress(); }
      if (event.key === 'ArrowRight') { demoProgress = Math.min(1, demoProgress + 0.06); drawDemoProgress(); }
    });
    window.addEventListener('scroll', dockDemo, { passive: true });
    window.addEventListener('resize', function () { resizeDemo(); dockDemo(); }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && demoFrame) { window.cancelAnimationFrame(demoFrame); demoFrame = 0; }
      else if (!document.hidden && demoPlaying) { demoLastTime = 0; demoFrame = window.requestAnimationFrame(animateDemo); }
    });
    if (routePath && routePath.getTotalLength) resizeDemo();
    updateDemoControl();
    drawDemoProgress();
    setDemoPlaying(demoPlaying);
    dockDemo();
  }

})();

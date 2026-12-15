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
    var emailInput = form.querySelector('input[name="email_address"], input[type="email"]');
    var fields = form.querySelector('.formkit-fields');
    if (emailInput) {
      emailInput.type = 'email';
      emailInput.placeholder = 'Work email';
      emailInput.setAttribute('aria-label', 'Work email');
      emailInput.setAttribute('autocomplete', 'email');
      emailInput.required = true;
    }
    if (fields && emailInput && !form.querySelector('input[name="fields[first_name]"]')) {
      var nameField = document.createElement('div');
      nameField.className = 'formkit-field';
      var nameInput = document.createElement('input');
      nameInput.className = 'formkit-input';
      nameInput.type = 'text';
      nameInput.name = 'fields[first_name]';
      nameInput.placeholder = 'Your name';
      nameInput.setAttribute('aria-label', 'Your name');
      nameInput.setAttribute('autocomplete', 'name');
      nameInput.required = true;
      nameField.appendChild(nameInput);
      var emailField = emailInput.closest('.formkit-field');
      fields.insertBefore(nameField, emailField || emailInput);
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

  // Lightweight projected 3D scene: a single route corridor, document planes, and depth markers.
  // Scroll moves the camera through the world; it remains behind the content and never captures input.
  var depthCanvas = document.getElementById('depthCanvas');
  var depthContext = depthCanvas && depthCanvas.getContext ? depthCanvas.getContext('2d', { alpha: true }) : null;
  if (depthCanvas && depthContext) {
    var depthWidth = 0;
    var depthHeight = 0;
    var depthRatio = 1;
    var depthProgress = 0;
    var depthNeedsDraw = true;
    var depthLastFrame = 0;
    var depthRaf = 0;
    var depthTime = 0;
    var depthReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var depthPanels = [];
    for (var panelIndex = 0; panelIndex < 12; panelIndex += 1) {
      depthPanels.push({
        x: Math.sin(panelIndex * 1.72) * 285,
        y: -2850 + panelIndex * 520,
        z: 620 + (panelIndex % 4) * 310,
        yaw: Math.sin(panelIndex * 2.3) * 0.25,
        pitch: Math.cos(panelIndex * 1.4) * 0.07,
        width: 170 + (panelIndex % 3) * 18,
        height: 100 + (panelIndex % 2) * 18,
        variant: panelIndex % 3
      });
    }
    var depthParticles = [];
    for (var particleIndex = 0; particleIndex < 88; particleIndex += 1) {
      depthParticles.push({
        x: (Math.random() - 0.5) * 1120,
        y: (Math.random() - 0.5) * 6100,
        z: 420 + Math.random() * 2050,
        phase: Math.random() * Math.PI * 2,
        size: 0.6 + Math.random() * 1.5
      });
    }
    function resizeDepthCanvas() {
      depthRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      depthWidth = window.innerWidth;
      depthHeight = window.innerHeight;
      depthCanvas.width = Math.max(1, Math.round(depthWidth * depthRatio));
      depthCanvas.height = Math.max(1, Math.round(depthHeight * depthRatio));
      depthContext.setTransform(depthRatio, 0, 0, depthRatio, 0, 0);
      depthNeedsDraw = true;
      if (depthReduced) drawDepthScene(performance.now());
    }
    function updateDepthProgress() {
      var root = document.documentElement;
      var scrollRange = root.scrollHeight - root.clientHeight;
      depthProgress = scrollRange > 0 ? Math.min(1, Math.max(0, root.scrollTop / scrollRange)) : 0;
      depthNeedsDraw = true;
    }
    function projectDepthPoint(point, time) {
      var cameraY = -1600 + depthProgress * 3200;
      var cameraZ = 0;
      var rotation = depthProgress * 0.3 + (depthReduced ? 0 : Math.sin(time * 0.00018) * 0.035);
      var dx = point.x;
      var dy = point.y - cameraY;
      var dz = point.z - cameraZ;
      var cosine = Math.cos(rotation);
      var sine = Math.sin(rotation);
      var rotatedX = dx * cosine - dz * sine;
      var rotatedZ = dx * sine + dz * cosine;
      if (rotatedZ < 130) return null;
      var focal = Math.max(depthHeight * 0.94, 420);
      var scale = focal / rotatedZ;
      return { x: depthWidth * 0.5 + rotatedX * scale, y: depthHeight * 0.5 + dy * scale, scale: scale, z: rotatedZ };
    }
    function drawDepthLine(points, color, width, time) {
      depthContext.beginPath();
      var started = false;
      points.forEach(function (point) {
        var projected = projectDepthPoint(point, time);
        if (!projected || projected.x < -140 || projected.x > depthWidth + 140 || projected.y < -140 || projected.y > depthHeight + 140) {
          started = false;
          return;
        }
        if (!started) { depthContext.moveTo(projected.x, projected.y); started = true; }
        else depthContext.lineTo(projected.x, projected.y);
      });
      depthContext.strokeStyle = color;
      depthContext.lineWidth = width;
      depthContext.stroke();
    }
    function drawDepthPanel(panel, time) {
      var floatY = depthReduced ? 0 : Math.sin(time * 0.00065 + panel.variant) * 9;
      function corner(localX, localY) {
        return projectDepthPoint({
          x: panel.x + localX * Math.cos(panel.yaw),
          y: panel.y + localY + floatY,
          z: panel.z + localX * Math.sin(panel.yaw) + localY * Math.sin(panel.pitch)
        }, time);
      }
      var halfW = panel.width / 2;
      var halfH = panel.height / 2;
      var corners = [corner(-halfW, -halfH), corner(halfW, -halfH), corner(halfW, halfH), corner(-halfW, halfH)];
      if (corners.some(function (cornerPoint) { return !cornerPoint; })) return;
      if (corners.every(function (point) { return point.x < -250 || point.x > depthWidth + 250 || point.y < -250 || point.y > depthHeight + 250; })) return;
      var averageScale = corners.reduce(function (sum, point) { return sum + point.scale; }, 0) / corners.length;
      var alpha = Math.max(0.12, Math.min(0.62, averageScale * 0.72));
      depthContext.beginPath();
      depthContext.moveTo(corners[0].x, corners[0].y);
      for (var i = 1; i < corners.length; i += 1) depthContext.lineTo(corners[i].x, corners[i].y);
      depthContext.closePath();
      depthContext.fillStyle = 'rgba(47,74,58,' + (0.025 + alpha * 0.055) + ')';
      depthContext.fill();
      depthContext.strokeStyle = 'rgba(199,255,77,' + (0.12 + alpha * 0.3) + ')';
      depthContext.lineWidth = Math.max(0.65, averageScale * 1.2);
      depthContext.stroke();

      function drawLocalBar(x1, y1, x2, y2, opacity, thickness) {
        var a = corner(x1, y1);
        var b = corner(x2, y2);
        if (!a || !b) return;
        depthContext.beginPath();
        depthContext.moveTo(a.x, a.y);
        depthContext.lineTo(b.x, b.y);
        depthContext.strokeStyle = 'rgba(199,255,77,' + opacity + ')';
        depthContext.lineWidth = Math.max(thickness, averageScale * thickness * 2);
        depthContext.stroke();
      }
      drawLocalBar(-halfW * 0.72, -halfH * 0.55, halfW * 0.08, -halfH * 0.55, 0.62, 1.1);
      drawLocalBar(-halfW * 0.72, -halfH * 0.25, halfW * 0.65, -halfH * 0.25, 0.28, 0.8);
      drawLocalBar(-halfW * 0.72, 0, halfW * 0.35, 0, 0.22, 0.8);
      drawLocalBar(-halfW * 0.72, halfH * 0.35, halfW * 0.52, halfH * 0.35, 0.34, 0.9);
      var marker = corner(halfW * 0.68, -halfH * 0.53);
      if (marker) {
        depthContext.beginPath();
        depthContext.arc(marker.x, marker.y, Math.max(1.4, averageScale * 3), 0, Math.PI * 2);
        depthContext.fillStyle = 'rgba(199,255,77,.9)';
        depthContext.fill();
      }
    }
    function drawDepthScene(time) {
      if (!depthContext || !depthWidth || !depthHeight) return;
      depthTime = time;
      depthContext.clearRect(0, 0, depthWidth, depthHeight);
      var corridor = [];
      var leftRail = [];
      var rightRail = [];
      for (var step = 0; step <= 76; step += 1) {
        var routeY = -3300 + step * 86;
        var sway = Math.sin(routeY * 0.00135 + (depthReduced ? 0 : time * 0.00018)) * 195;
        var routeZ = 1020 + Math.cos(routeY * 0.0011) * 175;
        corridor.push({ x: sway, y: routeY, z: routeZ });
        leftRail.push({ x: sway - 24, y: routeY, z: routeZ + 10 });
        rightRail.push({ x: sway + 24, y: routeY, z: routeZ - 10 });
      }
      drawDepthLine(corridor, 'rgba(199,255,77,.2)', 1.05, time);
      drawDepthLine(leftRail, 'rgba(199,255,77,.28)', 0.7, time);
      drawDepthLine(rightRail, 'rgba(47,74,58,.32)', 0.8, time);

      // Thin orbital rings appear at different depths, so the route feels like a continuous world.
      for (var ringIndex = 0; ringIndex < 9; ringIndex += 1) {
        var ringY = -2400 + ringIndex * 600;
        var ringPoints = [];
        for (var angleIndex = 0; angleIndex <= 40; angleIndex += 1) {
          var angle = (angleIndex / 40) * Math.PI * 2;
          ringPoints.push({ x: Math.cos(angle) * (330 + ringIndex * 8), y: ringY + Math.sin(angle) * 55, z: 880 + Math.sin(angle) * 180 + ringIndex * 40 });
        }
        drawDepthLine(ringPoints, ringIndex % 2 ? 'rgba(199,255,77,.12)' : 'rgba(47,74,58,.17)', 0.75, time);
      }

      depthPanels.slice().sort(function (a, b) { return b.z - a.z; }).forEach(function (panel) { drawDepthPanel(panel, time); });
      depthParticles.forEach(function (particle) {
        var drift = depthReduced ? 0 : Math.sin(time * 0.0005 + particle.phase) * 14;
        var projected = projectDepthPoint({ x: particle.x + drift, y: particle.y + drift * 1.5, z: particle.z }, time);
        if (!projected || projected.x < 0 || projected.x > depthWidth || projected.y < 0 || projected.y > depthHeight) return;
        var radius = Math.max(0.55, Math.min(2.3, projected.scale * particle.size * 2.2));
        depthContext.beginPath();
        depthContext.arc(projected.x, projected.y, radius, 0, Math.PI * 2);
        depthContext.fillStyle = particle.phase > 3 ? 'rgba(199,255,77,.48)' : 'rgba(47,74,58,.32)';
        depthContext.fill();
      });
    }
    function depthLoop(time) {
      if (!document.hidden && (depthNeedsDraw || (!depthReduced && time - depthLastFrame > 32))) {
        drawDepthScene(time);
        depthLastFrame = time;
        depthNeedsDraw = false;
      }
      depthRaf = window.requestAnimationFrame(depthLoop);
    }
    window.addEventListener('resize', resizeDepthCanvas, { passive: true });
    window.addEventListener('scroll', updateDepthProgress, { passive: true });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) depthNeedsDraw = true; });
    resizeDepthCanvas();
    updateDepthProgress();
    if (!depthReduced) depthRaf = window.requestAnimationFrame(depthLoop);
    else drawDepthScene(performance.now());
  }
})();

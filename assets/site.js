(function () {
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  document.querySelectorAll('.has-sub > button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.parentElement.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.has-sub.open').forEach(function (li) {
      li.classList.remove('open');
      li.querySelector('button').setAttribute('aria-expanded', 'false');
    });
  });

  // Lower-case and drop accents so "seminaire" matches "Séminaire" (same rule as the build's fold()).
  function fold(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
  }

  // Category filters + text search. Without JavaScript everything stays visible.
  // opts.syncUrl: keep ?type= and ?q= in the address bar so a filtered view can be shared.
  function setup(scope, items, opts) {
    opts = opts || {};
    var chips = scope.querySelectorAll('.filters .chip');
    var status = scope.querySelector('.filter-status');
    var input = scope.querySelector('.search input');
    var moreBtn = scope.querySelector('.more-years');
    var current = 'all';
    var expanded = false;

    function apply() {
      var q = input ? fold(input.value.trim()) : '';
      var words = q.split(/\s+/).filter(Boolean);   // every word must appear, in any order
      var narrowing = q !== '' || current !== 'all';
      var shown = 0;
      items.forEach(function (el) {
        var cats = (el.getAttribute('data-cats') || '').split(' ');
        var text = el.getAttribute('data-text') || fold(el.textContent);
        var ok = (current === 'all' || cats.indexOf(current) >= 0) && words.every(function (w) { return text.indexOf(w) >= 0; });
        el.hidden = !ok;
        if (ok) shown++;
      });
      // Member tiers and archive years disappear when a filter leaves them empty.
      scope.querySelectorAll('section.tier').forEach(function (sec) {
        sec.hidden = !sec.querySelector('.member-card:not([hidden])');
      });
      scope.querySelectorAll('section.arch-year').forEach(function (sec) {
        var empty = !sec.querySelector('li:not([hidden])');
        var folded = sec.classList.contains('is-older') && !expanded && !narrowing;
        sec.hidden = empty || folded;
      });
      if (moreBtn) moreBtn.hidden = expanded || narrowing || !scope.querySelector('section.arch-year.is-older');
      if (status) {
        var emptyMsg = status.getAttribute('data-empty');
        status.textContent = narrowing || !moreBtn
          ? ((shown === 0 && emptyMsg) ? emptyMsg : status.getAttribute('data-template').replace('{n}', shown))
          : '';
      }
      if (opts.syncUrl && window.history && history.replaceState) {
        var params = new URLSearchParams(location.search);
        if (current !== 'all') params.set('type', current); else params.delete('type');
        if (input && input.value.trim()) params.set('q', input.value.trim()); else params.delete('q');
        var qs = params.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
      }
    }
    function select(value) {
      current = value;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-filter') === value ? 'true' : 'false'); });
    }
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () { select(chip.getAttribute('data-filter')); apply(); });
    });
    if (input) input.addEventListener('input', apply);
    if (moreBtn) moreBtn.addEventListener('click', function () {
      expanded = true;
      apply();
      var first = scope.querySelector('section.arch-year.is-older h3 a');
      if (first) first.focus();
    });

    if (opts.syncUrl) {
      var params = new URLSearchParams(location.search);
      var type = params.get('type');
      if (type && scope.querySelector('.chip[data-filter="' + type + '"]')) select(type);
      if (input && params.get('q')) input.value = params.get('q');
    }
    apply();
  }

  var archive = document.querySelector('.archive');
  if (archive) {
    setup(archive, Array.prototype.slice.call(archive.querySelectorAll('.arch-list li')), { syncUrl: true });
    // Activity cards link to "?type=…#archive": apply without reloading when already on the page.
    document.querySelectorAll('a.type-link').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var type = new URL(a.href).searchParams.get('type') || 'all';
        var chip = archive.querySelector('.chip[data-filter="' + type + '"]');
        if (!chip) return;
        e.preventDefault();
        chip.click();
        archive.scrollIntoView({ behavior: 'smooth', block: 'start' });
        chip.focus({ preventScroll: true });
      });
    });
  }
  var content = document.querySelector('.content');
  var cards = document.querySelectorAll('.events .event, .member-grid .member-card');
  if (content && cards.length && content.querySelector(':scope > .filters')) {
    setup(content, Array.prototype.slice.call(cards));
  }

  // Year pages: a link to one event (#id, e.g. from "latest events") shows that event alone,
  // with a way back to the whole year. Without JavaScript the page simply scrolls to it.
  var eventList = document.querySelector('.content .events');
  if (eventList && content) {
    var isFr = document.documentElement.lang === 'fr';
    var yearLink = document.querySelector('.years a[aria-current]');
    var yearLabel = yearLink ? yearLink.textContent : '';
    var all = eventList.querySelectorAll('.event');
    var back = document.createElement('p');
    back.className = 'single-back';
    back.hidden = true;
    back.innerHTML = '<a href="' + location.pathname + '"></a>';
    back.firstChild.textContent = '← ' + (isFr ? 'Tous les événements ' + yearLabel + ' (' + all.length + ')'
                                               : yearLabel + '년 행사 전체 보기 (' + all.length + '개)');
    eventList.parentNode.insertBefore(back, eventList);
    var baseTitle = document.title;
    var focusEvent = function () {
      var id = decodeURIComponent(location.hash.slice(1));
      var target = id && document.getElementById(id);
      var single = !!(target && target.classList.contains('event') && eventList.contains(target));
      content.classList.toggle('is-single', single);
      back.hidden = !single;
      all.forEach(function (ev) { ev.classList.toggle('is-target', ev === target); });
      if (single) {
        target.hidden = false;
        var h = target.querySelector('h2, h3');
        document.title = (h ? h.textContent + ' | ' : '') + baseTitle;
        // Start at the top (title, then the way back), not at the browser's jump to the anchor.
        window.scrollTo(0, 0);
        setTimeout(function () { window.scrollTo(0, 0); }, 0);
      } else {
        document.title = baseTitle;
      }
    };
    back.firstChild.addEventListener('click', function (e) {
      e.preventDefault();
      history.pushState(null, '', location.pathname + location.search);
      focusEvent();
      window.scrollTo(0, 0);
    });
    window.addEventListener('hashchange', focusEvent);
    window.addEventListener('popstate', focusEvent);
    focusEvent();
    window.addEventListener('load', function () { if (content.classList.contains('is-single')) window.scrollTo(0, 0); });
  }

  var fr = document.documentElement.lang === 'fr';
  var T = fr
    ? { viewer: 'Visionneuse de photos', close: 'Fermer', prev: 'Photo précédente', next: 'Photo suivante',
        original: 'Ouvrir l’original', view: 'agrandir' }
    : { viewer: '사진 보기', close: '닫기', prev: '이전 사진', next: '다음 사진',
        original: '원본 파일 열기', view: '크게 보기' };

  // Year pages: keep the current year visible in the scrollable row of years.
  var curYear = document.querySelector('.years a[aria-current]');
  if (curYear) {
    var row = curYear.parentElement;
    if (row.scrollWidth > row.clientWidth) row.scrollLeft = curYear.offsetLeft - row.clientWidth / 2 + curYear.offsetWidth / 2;
  }

  // Long galleries: first photos, then "more photos". Without JavaScript every photo stays visible.
  document.querySelectorAll('.gallery.is-long').forEach(function (g) {
    var btn = g.nextElementSibling;
    if (!btn || !btn.classList.contains('gallery-more')) return;
    g.classList.add('is-collapsed');
    btn.hidden = false;
    btn.addEventListener('click', function () {
      var firstHidden = g.querySelectorAll('a')[6];
      g.classList.remove('is-collapsed');
      btn.hidden = true;
      if (firstHidden) firstHidden.focus();
    });
  });

  // Photo viewer: photos open in the page, with previous/next, keyboard and swipe.
  // Without JavaScript (or without <dialog>), the links still open the full-size file.
  var photoLinks = document.querySelectorAll('.content a.img-link');
  if (photoLinks.length && typeof HTMLDialogElement === 'function') {
    var dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', T.viewer);
    dlg.innerHTML =
      '<figure class="lb-figure"><img alt=""><figcaption></figcaption></figure>' +
      '<p class="lb-bar"><span class="lb-count" aria-live="polite"></span><a class="lb-orig" target="_blank" rel="noopener"></a></p>' +
      '<button type="button" class="lb-prev">‹</button><button type="button" class="lb-next">›</button>' +
      '<button type="button" class="lb-close">×</button>';
    document.body.appendChild(dlg);
    var lbImg = dlg.querySelector('img'), lbCap = dlg.querySelector('figcaption');
    var lbCount = dlg.querySelector('.lb-count'), lbOrig = dlg.querySelector('.lb-orig');
    var btnPrev = dlg.querySelector('.lb-prev'), btnNext = dlg.querySelector('.lb-next'), btnClose = dlg.querySelector('.lb-close');
    btnPrev.setAttribute('aria-label', T.prev);
    btnNext.setAttribute('aria-label', T.next);
    btnClose.setAttribute('aria-label', T.close);
    lbOrig.textContent = T.original;
    var group = [], index = 0, opener = null;

    function altOf(a) { var i = a.querySelector('img'); return i ? i.alt : ''; }
    function show(i) {
      index = (i + group.length) % group.length;
      var a = group[index];
      lbImg.src = a.href;
      lbImg.alt = altOf(a);
      lbCap.textContent = altOf(a);
      lbCount.textContent = group.length > 1 ? (index + 1) + ' / ' + group.length : '';
      lbOrig.href = a.href;
      btnPrev.hidden = btnNext.hidden = group.length < 2;
      [index - 1, index + 1].forEach(function (j) {   // preload neighbours
        var n = group[(j + group.length) % group.length];
        if (n) { var im = new Image(); im.src = n.href; }
      });
    }
    function scopeOf(a) { return a.closest('article') || a.closest('.gallery') || a.parentElement; }

    photoLinks.forEach(function (a) {
      a.setAttribute('aria-label', altOf(a) + ' (' + T.view + ')');
      a.removeAttribute('target');
      a.addEventListener('click', function (e) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        group = Array.prototype.slice.call(scopeOf(a).querySelectorAll('a.img-link'));
        opener = a;
        show(group.indexOf(a));
        dlg.showModal();
        btnClose.focus();
      });
    });
    btnPrev.addEventListener('click', function () { show(index - 1); });
    btnNext.addEventListener('click', function () { show(index + 1); });
    btnClose.addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { show(index - 1); e.preventDefault(); }
      if (e.key === 'ArrowRight') { show(index + 1); e.preventDefault(); }
    });
    dlg.addEventListener('close', function () {
      lbImg.removeAttribute('src');
      if (opener) opener.focus();
    });
    var startX = null;
    dlg.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
    dlg.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 50 && group.length > 1) show(index + (dx < 0 ? 1 : -1));
    });
  }
})();

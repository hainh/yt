(function () {
  'use strict';

  var BTN_CLASS = '__yt_playlist_add_btn';

  var SVG_PLUS =
    '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';

  var SVG_CHECK =
    '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4caf50" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  var SVG_SPINNER =
    '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10" stroke-dasharray="30 70" stroke-linecap="round"/></svg>';

  var toasts = [];

  function showToast(msg, type) {
    var toast = document.createElement('div');
    var bg = type === 'error' ? '#c62828' : '#2ba640';
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '24px',
      left: '50%',
      transform: 'translateX(-50%)',
      background: bg,
      color: '#fff',
      padding: '10px 20px',
      borderRadius: '8px',
      fontSize: '14px',
      fontFamily: 'Roboto, Arial, sans-serif',
      zIndex: '999999',
      boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
      opacity: '0',
      transition: 'opacity 0.25s',
      pointerEvents: 'none',
      maxWidth: '420px',
      textAlign: 'center',
    });
    toast.textContent = msg;
    document.body.appendChild(toast);

    requestAnimationFrame(function () {
      toast.style.opacity = '1';
    });

    toasts.push(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
        var idx = toasts.indexOf(toast);
        if (idx !== -1) toasts.splice(idx, 1);
      }, 300);
    }, 4000);
  }

  function cleanVideoUrl(url) {
    var u = new URL(url);
    var videoId = u.searchParams.get('v');
    if (videoId) return 'https://www.youtube.com/watch?v?v=' + videoId;
    var shortsMatch = u.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{11})/);
    if (shortsMatch) return 'https://www.youtube.com/watch?v=' + shortsMatch[1];
    return url;
  }

  function setLoading(btn) {
    btn.innerHTML = SVG_SPINNER;
    btn.style.color = '#fff';
    btn.style.background = 'rgba(0,0,0,0.7)';
    btn.style.pointerEvents = 'none';
    btn.querySelector('svg').style.animation = '__yt_spin 0.8s linear infinite';
  }

  function setSuccess(btn) {
    btn.innerHTML = SVG_CHECK;
    btn.style.color = '#4caf50';
    btn.style.background = 'rgba(0,0,0,0.7)';
    btn.style.pointerEvents = 'none';
    btn.title = 'Added to playlist';
  }

  function setError(btn, msg) {
    btn.style.color = '#ff4444';
    btn.style.background = 'rgba(0,0,0,0.7)';
    btn.title = msg;
    btn.style.pointerEvents = 'none';
  }

  function resetButton(btn) {
    btn.innerHTML = SVG_PLUS;
    btn.style.color = '#fff';
    btn.style.background = 'rgba(0,0,0,0.55)';
    btn.style.pointerEvents = '';
    btn.title = 'Add to playlist';
  }

  function createOverlayButton(videoUrl) {
    var btn = document.createElement('button');
    btn.className = BTN_CLASS;
    btn.title = 'Add to playlist';
    btn.innerHTML = SVG_PLUS;
    Object.assign(btn.style, {
      position: 'absolute',
      top: '4px',
      right: '4px',
      width: '26px',
      height: '26px',
      padding: '0',
      border: 'none',
      background: 'rgba(0,0,0,0.55)',
      color: '#fff',
      cursor: 'pointer',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: '99',
      transition: 'background 0.15s',
    });

    btn.addEventListener('mouseenter', function () {
      if (btn.style.pointerEvents !== 'none') {
        btn.style.background = 'rgba(0,0,0,0.75)';
      }
    });
    btn.addEventListener('mouseleave', function () {
      if (btn.style.pointerEvents !== 'none') {
        btn.style.background = 'rgba(0,0,0,0.55)';
      }
    });

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      setLoading(btn);

      chrome.runtime.sendMessage(
        { type: 'ADD_TO_PLAYLIST', url: videoUrl },
        function (response) {
          if (chrome.runtime.lastError) {
            setError(btn, 'Extension error');
            showToast('Extension error: ' + chrome.runtime.lastError.message, 'error');
            setTimeout(function () { resetButton(btn); }, 2000);
            return;
          }
          if (response && response.ok) {
            setSuccess(btn);
          } else {
            var errMsg = (response && response.error) || 'Failed';
            setError(btn, errMsg);
            showToast(errMsg, 'error');
            setTimeout(function () { resetButton(btn); }, 2500);
          }
        }
      );
    });

    return btn;
  }

  function injectOnThumbnail(container, videoUrl) {
    if (!container || container.querySelector('.' + BTN_CLASS)) return;
    var cs = getComputedStyle(container);
    if (cs.position === 'static') {
      container.style.position = 'relative';
    }
    container.appendChild(createOverlayButton(videoUrl));
  }

  var lastMainVideoUrl = null;

  function injectMainVideo() {
    var videoUrl = cleanVideoUrl(window.location.href);
    var titleEl = document.querySelector(
      'h1.ytd-watch-metadata yt-formatted-string, h1.style-scope.ytd-watch-metadata yt-formatted-string'
    );
    if (!titleEl) return;
    var h1 = titleEl.closest('h1');
    if (!h1) return;

    if (videoUrl === lastMainVideoUrl) return;
    lastMainVideoUrl = videoUrl;

    var existingBtn = h1.querySelector('.' + BTN_CLASS);
    if (existingBtn && existingBtn.parentNode) {
      existingBtn.parentNode.remove();
    }
    if (h1.style.display !== 'flex') {
      h1.style.display = 'flex';
      h1.style.alignItems = 'center';
    }
    var wrapper = document.createElement('span');
    wrapper.style.display = 'inline-flex';
    wrapper.style.alignItems = 'center';
    wrapper.style.flexShrink = '0';
    wrapper.style.marginLeft = '8px';
    var btn = createOverlayButton(videoUrl);
    btn.style.position = 'static';
    wrapper.appendChild(btn);
    h1.appendChild(wrapper);
  }

  function injectOnThumbnails() {
    // Strategy 1: Standard thumbnail links in video renderers
    var thumbLinks = document.querySelectorAll('a#thumbnail');
    for (var i = 0; i < thumbLinks.length; i++) {
      var link = thumbLinks[i];
      if (!link.href || link.href.indexOf('/watch') === -1) continue;
      injectOnThumbnail(link, cleanVideoUrl(link.href));
    }

    // Strategy 2: yt-lockup-view-model (playlist page, new layout)
    var lockups = document.querySelectorAll('yt-lockup-view-model');
    for (var j = 0; j < lockups.length; j++) {
      var lockup = lockups[j];
      var linkInLockup = lockup.querySelector('a[href*="/watch"]');
      if (!linkInLockup) continue;
      var thumbContainer = lockup.querySelector('yt-thumbnail-view-model > div, yt-thumbnail-view-model');
      if (!thumbContainer) {
        // fallback: find the img and go up
        var img = lockup.querySelector('yt-thumbnail-view-model img');
        if (img) thumbContainer = img.closest('yt-thumbnail-view-model');
      }
      if (!thumbContainer) continue;
      injectOnThumbnail(thumbContainer, cleanVideoUrl(linkInLockup.href));
    }

    // Strategy 3: yt-thumbnail-view-model in other contexts
    var thumbModels = document.querySelectorAll('yt-thumbnail-view-model');
    for (var k = 0; k < thumbModels.length; k++) {
      var tm = thumbModels[k];
      if (tm.querySelector('.' + BTN_CLASS)) continue;
      // Walk up to find the link with /watch
      var parentLink = tm.closest('a[href*="/watch"]');
      if (!parentLink) continue;
      var div = tm.querySelector('div');
      injectOnThumbnail(div || tm, cleanVideoUrl(parentLink.href));
    }
  }

  function injectAll() {
    injectMainVideo();
    injectOnThumbnails();
  }

  // Inject spinner keyframes once
  var styleEl = document.createElement('style');
  styleEl.textContent =
    '@keyframes __yt_spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
  document.head.appendChild(styleEl);

  injectAll();

  var pending = false;
  function scheduleInject() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      observer.disconnect();
      injectAll();
      observer.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true,
      });
    });
  }

  var observer = new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      if (mutations[i].addedNodes.length > 0) {
        scheduleInject();
        return;
      }
    }
  });
  observer.observe(document.body || document.documentElement, {
    childList: true,
    subtree: true,
  });
})();

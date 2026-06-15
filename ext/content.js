(function () {
  'use strict';

  var BTN_CLASS = '__yt_playlist_add_btn';

  var SVG_PLUS =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';

  var SVG_CHECK =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2ba640" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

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

  function createButton(videoUrl) {
    var btn = document.createElement('button');
    btn.className = BTN_CLASS;
    btn.title = 'Add to playlist';
    btn.innerHTML = SVG_PLUS;
    Object.assign(btn.style, {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '26px',
      height: '26px',
      padding: '0',
      border: 'none',
      background: 'transparent',
      color: '#909090',
      cursor: 'pointer',
      borderRadius: '50%',
      flexShrink: '0',
      verticalAlign: 'middle',
      transition: 'color 0.15s, background 0.15s',
    });

    btn.addEventListener('mouseenter', function () {
      btn.style.color = '#3ea6ff';
      btn.style.background = 'rgba(255,255,255,0.08)';
    });
    btn.addEventListener('mouseleave', function () {
      if (btn.style.pointerEvents !== 'none') {
        btn.style.color = '#909090';
        btn.style.background = 'transparent';
      }
    });

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      btn.style.pointerEvents = 'none';

      chrome.runtime.sendMessage(
        { type: 'ADD_TO_PLAYLIST', url: videoUrl },
        function (response) {
          if (chrome.runtime.lastError) {
            showError(btn, 'Extension error');
            showToast('Extension error: ' + chrome.runtime.lastError.message, 'error');
            resetAfterDelay(btn);
            return;
          }
          if (response && response.ok) {
            btn.innerHTML = SVG_CHECK;
            btn.style.color = '#2ba640';
          } else {
            var errMsg = (response && response.error) || 'Failed';
            showError(btn, errMsg);
            showToast(errMsg, 'error');
          }
          resetAfterDelay(btn);
        }
      );
    });

    return btn;
  }

  function showError(btn, msg) {
    btn.style.color = '#ff4444';
    btn.title = msg;
  }

  function resetAfterDelay(btn) {
    setTimeout(function () {
      btn.innerHTML = SVG_PLUS;
      btn.style.color = '#909090';
      btn.style.background = 'transparent';
      btn.style.pointerEvents = '';
      btn.title = 'Add to playlist';
    }, 2000);
  }

  function cleanVideoUrl(url) {
    var u = new URL(url);
    var videoId = u.searchParams.get('v');
    if (videoId) return 'https://www.youtube.com/watch?v=' + videoId;
    var shortsMatch = u.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{11})/);
    if (shortsMatch) return 'https://www.youtube.com/watch?v=' + shortsMatch[1];
    return url;
  }

  function getVideoUrl(el) {
    var link = el.querySelector('a#video-title, a#thumbnail, a.ytd-thumbnail');
    if (link && link.href && link.href.indexOf('/watch') !== -1) {
      return cleanVideoUrl(link.href);
    }
    return null;
  }

  function injectButton(container, videoUrl) {
    if (container.querySelector('.' + BTN_CLASS)) return;
    container.style.display = 'flex';
    container.style.alignItems = 'center';
    var btn = createButton(videoUrl);
    var wrapper = document.createElement('span');
    wrapper.style.display = 'inline-flex';
    wrapper.style.alignItems = 'center';
    wrapper.style.flexShrink = '0';
    wrapper.appendChild(btn);
    container.appendChild(wrapper);
  }

  function injectMainVideo() {
    var titleEl = document.querySelector(
      'h1.ytd-watch-metadata yt-formatted-string, h1.style-scope.ytd-watch-metadata yt-formatted-string'
    );
    if (titleEl) {
      var h1 = titleEl.closest('h1');
      if (h1) {
        injectButton(h1, cleanVideoUrl(window.location.href));
      }
    }
  }

  function injectSuggestedVideos() {
    var renderers = document.querySelectorAll(
      'ytd-compact-video-renderer, ytd-video-renderer, ytd-playlist-video-renderer, ytd-rich-item-renderer, ytd-grid-video-renderer'
    );
    for (var i = 0; i < renderers.length; i++) {
      var r = renderers[i];
      var videoUrl = getVideoUrl(r);
      if (!videoUrl) continue;

      var titleEl = r.querySelector('#video-title');
      if (!titleEl) continue;

      if (r.querySelector('.' + BTN_CLASS)) continue;

      var titleParent = titleEl.parentElement;
      if (titleParent) {
        injectButton(titleParent, videoUrl);
      }
    }
  }

  function injectAll() {
    injectMainVideo();
    injectSuggestedVideos();
  }

  injectAll();

  var observer = new MutationObserver(function () {
    injectAll();
  });
  observer.observe(document.body || document.documentElement, {
    childList: true,
    subtree: true,
  });
})();

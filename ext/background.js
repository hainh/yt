chrome.runtime.onInstalled.addListener(function () {
  chrome.contextMenus.create({
    id: 'send-yt-link',
    title: 'Send to playlist',
    contexts: ['link'],
    targetUrlPatterns: ['*://www.youtube.com/watch*', '*://youtu.be/*'],
  });
});

chrome.contextMenus.onClicked.addListener(function (info) {
  if (info.menuItemId === 'send-yt-link' && info.linkUrl) {
    addToPlaylist(info.linkUrl);
  }
});

chrome.runtime.onMessage.addListener(function (request, _sender, sendResponse) {
  if (request.type === 'ADD_TO_PLAYLIST') {
    addToPlaylist(request.url)
      .then(function (data) { sendResponse({ ok: true, data: data }); })
      .catch(function (err) { sendResponse({ ok: false, error: err.message }); });
    return true; // keep channel open for async sendResponse
  }
});

function addToPlaylist(url, host) {
  return fetch(`http://${host || '192.168.0.165'}:9080/api/playlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: url }),
  }).then(function (r) {
    return r.json().then(function (data) {
      if (!r.ok) throw new Error(data.error || 'Request failed');
      return data;
    });
  }).catch(function (err) {
    if (!host) {
      return addToPlaylist(url, 'localhost');
    }
    throw err;
  });
}

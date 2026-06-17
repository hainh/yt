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
    return true;
  }
  if (request.type === 'FETCH_PLAYLIST') {
    callApi('GET', '/api/playlist')
      .then(function (data) { sendResponse({ ok: true, data: data }); })
      .catch(function (err) { sendResponse({ ok: false, error: err.message }); });
    return true;
  }
  if (request.type === 'DELETE_ITEM') {
    callApi('DELETE', '/api/playlist/' + encodeURIComponent(request.id))
      .then(function (data) { sendResponse({ ok: true, data: data }); })
      .catch(function (err) { sendResponse({ ok: false, error: err.message }); });
    return true;
  }
  if (request.type === 'REORDER') {
    callApi('PUT', '/api/playlist/reorder', { ids: request.ids })
      .then(function (data) { sendResponse({ ok: true, data: data }); })
      .catch(function (err) { sendResponse({ ok: false, error: err.message }); });
    return true;
  }
});

function callApi(method, path, body) {
  var hosts = ['192.168.0.165', 'localhost'];
  var requests = hosts.map(function (host) {
    var options = {
      method: method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }
    return fetch('http://' + host + ':9080' + path, options).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || 'Request failed');
        return data;
      });
    });
  });
  return Promise.any(requests);
}

function addToPlaylist(url) {
  return callApi('POST', '/api/playlist', { url: url });
}

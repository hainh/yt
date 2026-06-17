(function () {
  'use strict';

  var APP_URL = 'http://192.168.0.165:9080';
  var playlist = [];
  var pollTimer = null;

  function sendMsg(type, payload) {
    return new Promise(function (resolve, reject) {
      chrome.runtime.sendMessage(Object.assign({ type: type }, payload), function (res) {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (res && res.ok) resolve(res.data);
        else reject(new Error((res && res.error) || 'Unknown error'));
      });
    });
  }

  function fetchPlaylist() {
    return sendMsg('FETCH_PLAYLIST')
      .then(function (data) {
        playlist = (data.items || []).sort(function (a, b) { return a.addedAt - b.addedAt; });
        renderQueue();
        hideError();
      })
      .catch(function () {
        showError();
      });
  }

  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(fetchPlaylist, 3000);
  }

  function renderQueue() {
    var list = document.getElementById('queueList');
    var empty = document.getElementById('emptyMsg');
    var count = document.getElementById('count');
    list.innerHTML = '';

    if (playlist.length === 0) {
      empty.style.display = 'block';
      count.textContent = '';
      return;
    }
    empty.style.display = 'none';
    count.textContent = playlist.length + ' video' + (playlist.length > 1 ? 's' : '');

    var dragIndex = -1;

    playlist.forEach(function (item, idx) {
      var li = document.createElement('li');
      li.draggable = true;

      li.addEventListener('dragstart', function (e) {
        dragIndex = idx;
        li.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      li.addEventListener('dragend', function () {
        li.classList.remove('dragging');
        document.querySelectorAll('#queueList li').forEach(function (el) { el.classList.remove('drag-over'); });
      });
      li.addEventListener('dragover', function (e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (idx !== dragIndex) li.classList.add('drag-over');
      });
      li.addEventListener('dragleave', function () { li.classList.remove('drag-over'); });
      li.addEventListener('drop', function (e) {
        e.preventDefault();
        li.classList.remove('drag-over');
        if (dragIndex === -1 || dragIndex === idx) return;

        var moved = playlist.splice(dragIndex, 1)[0];
        playlist.splice(idx, 0, moved);
        renderQueue();

        sendMsg('REORDER', { ids: playlist.map(function (i) { return i.id; }) })
          .then(fetchPlaylist)
          .catch(function () {});
      });

      var thumb = document.createElement('img');
      thumb.className = 'thumb';
      thumb.src = item.video.thumbnail;
      thumb.alt = '';
      li.appendChild(thumb);

      var title = document.createElement('span');
      title.className = 'title';
      title.textContent = item.video.title;
      li.appendChild(title);

      var btn = document.createElement('button');
      btn.className = 'btn-remove';
      btn.textContent = 'Xoá';
      btn.type = 'button';
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        removeItem(item.id);
      });
      li.appendChild(btn);

      li.addEventListener('click', function () {
        chrome.tabs.create({ url: APP_URL });
      });

      list.appendChild(li);
    });
  }

  function removeItem(id) {
    sendMsg('DELETE_ITEM', { id: id })
      .then(fetchPlaylist)
      .catch(function () {});
  }

  function showError() {
    var el = document.getElementById('errorMsg');
    el.style.display = 'block';
    el.textContent = 'Không ket noi duoc server';
  }

  function hideError() {
    document.getElementById('errorMsg').style.display = 'none';
  }

  document.getElementById('refreshBtn').addEventListener('click', fetchPlaylist);

  fetchPlaylist();
  startPolling();
})();

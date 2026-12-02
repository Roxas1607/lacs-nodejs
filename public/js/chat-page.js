(function () {
  const app = document.getElementById('chat-app');
  if (!app) return;

  const userId = parseInt(app.dataset.userId, 10);
  const nom = app.dataset.nom;
  const statut = app.dataset.statut;
  const chatBox = document.getElementById('chat-box');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const chatSend = document.getElementById('chat-send');
  const statusEl = document.getElementById('chat-status');
  const room = 'chat_general';

  function setStatus(type, text) {
    statusEl.className = 'alert py-2 small mb-2 alert-' + type;
    statusEl.textContent = text;
  }

  function escapeHtml(text) {
    const d = document.createElement('div');
    d.textContent = text;
    return d.innerHTML;
  }

  function appendMessage(msg) {
    if (chatBox.querySelector('.text-muted.text-center')) {
      chatBox.innerHTML = '';
    }
    const isMine = msg.senderId === userId;
    const div = document.createElement('div');
    div.className =
      'mb-3 p-2 rounded ' + (isMine ? 'bg-primary-subtle ms-5' : 'bg-white me-5 border');
    div.innerHTML =
      '<strong>' +
      escapeHtml(msg.senderNom) +
      '</strong> ' +
      '<small class="text-muted">(' +
      escapeHtml(msg.senderStatut) +
      ')</small><br>' +
      escapeHtml(msg.message) +
      '<small class="text-muted d-block mt-1">' +
      new Date(msg.timestamp).toLocaleTimeString('fr-FR') +
      '</small>';
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  function loadHistory() {
    fetch('/api/messages/' + encodeURIComponent(room))
      .then((r) => r.json())
      .then((msgs) => {
        chatBox.innerHTML = '';
        if (!msgs.length) {
          chatBox.innerHTML =
            '<p class="text-muted text-center mb-0">Aucun message. Dites bonjour !</p>';
        } else {
          msgs.forEach(appendMessage);
        }
      })
      .catch(() => {
        chatBox.innerHTML =
          '<p class="text-warning mb-0">Historique indisponible.</p>';
      });
  }

  function ready() {
    const s = window.lacsSocket || (typeof initSocket === 'function' ? initSocket(userId, statut, nom, '') : null);
    if (!s) {
      setStatus('danger', 'Socket.io non chargé');
      loadHistory();
      return;
    }

    const onReady = () => {
      s.emit('join_chat', room);
      setStatus('success', 'Connecté au chat en temps réel (Socket.io)');
      loadHistory();
      s.on('chat_message', appendMessage);
      s.on('disconnect', () => setStatus('warning', 'Déconnecté'));
    };

    if (s.connected) onReady();
    else s.once('connect', onReady);

    chatForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const message = chatInput.value.trim();
      if (!message) return;
      if (!s.connected) {
        setStatus('danger', 'Serveur hors ligne.');
        return;
      }
      s.emit('chat_message', {
        room,
        message,
        senderId: userId,
        senderNom: nom,
        senderStatut: statut,
      });
      chatInput.value = '';
      chatInput.focus();
    });
  }

  ready();
})();

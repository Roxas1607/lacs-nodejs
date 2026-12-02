let socket = null;

function initSocket(userId, statut, nom, nodeUrl) {
  if (socket) return socket;

  socket = nodeUrl ? io(nodeUrl) : io();

  socket.on('connect', () => {
    socket.emit('join', { userId, statut, nom });
  });

  socket.on('connect_error', () => {
    console.warn('Socket.io: connexion impossible');
  });

  socket.on('new_task', (data) => {
    showNotification('Nouvelle demande', data.titre + ' — ' + data.clientNom);
  });

  socket.on('task_assigned', (data) => {
    showNotification('Tâche / checklist', data.titre);
  });

  socket.on('task_updated', (data) => {
    showNotification('Tâche ' + data.statut, data.titre);
  });

  window.lacsSocket = socket;
  return socket;
}

function showNotification(title, body) {
  const alert = document.createElement('div');
  alert.className = 'alert alert-info alert-dismissible fade show position-fixed shadow';
  alert.style.cssText = 'top:70px;right:20px;z-index:9999;min-width:300px';
  alert.innerHTML =
    '<strong>' + title + '</strong><br>' + body +
    '<button type="button" class="btn-close" data-bs-dismiss="alert"></button>';
  document.body.appendChild(alert);
  setTimeout(() => alert.remove(), 6000);
}

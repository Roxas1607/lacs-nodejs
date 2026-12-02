const ChatMessage = require('../models/ChatMessage');

function initSocket(io) {
  io.on('connection', (socket) => {
    socket.on('join', ({ userId, statut, nom }) => {
      socket.userId = userId;
      socket.statut = statut;
      socket.nom = nom;
      socket.join(`user_${userId}`);
      if (statut === 'travailleur') socket.join('travailleurs');
      if (statut === 'root') socket.join('root');
      if (statut === 'client') socket.join('clients');
    });

    socket.on('join_chat', (room) => {
      socket.join(room || 'chat_general');
    });

    socket.on('chat_message', async (payload) => {
      const { room, message, senderId, senderNom, senderStatut } = payload || {};
      if (!message || !String(message).trim()) return;

      let saved;
      try {
        saved = await ChatMessage.save(
          room || 'chat_general',
          senderId || null,
          senderNom || 'Anonyme',
          senderStatut || 'client',
          String(message).trim()
        );
      } catch (err) {
        console.error('chat save', err.message);
        saved = {
          id: Date.now(),
          room: room || 'chat_general',
          message: String(message).trim(),
          senderId: senderId || null,
          senderNom: senderNom || 'Anonyme',
          senderStatut: senderStatut || 'client',
          timestamp: new Date().toISOString(),
        };
      }

      io.to(room || 'chat_general').emit('chat_message', saved);
    });
  });
}

module.exports = { initSocket };

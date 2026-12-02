const { query } = require('../config/db');

class ChatMessage {
  static async save(room, senderStatusId, senderNom, senderStatut, message) {
    const result = await query(
      `INSERT INTO chat_messages (room, sender_status_id, sender_nom, sender_statut, message)
       VALUES (?, ?, ?, ?, ?)`,
      [room, senderStatusId, senderNom, senderStatut, message]
    );

    return {
      id: result.insertId,
      room,
      senderId: senderStatusId,
      senderNom,
      senderStatut,
      message,
      timestamp: new Date().toISOString(),
    };
  }

  static async getByRoom(room, limit = 100) {
    const rows = await query(
      `SELECT id, room, sender_status_id AS senderId, sender_nom AS senderNom,
              sender_statut AS senderStatut, message, created_at AS timestamp
       FROM chat_messages
       WHERE room = ?
       ORDER BY id ASC
       LIMIT ${Number(limit) || 100}`,
      [room]
    );

    return rows.map((row) => ({
      ...row,
      id: Number(row.id),
      senderId: row.senderId !== null ? Number(row.senderId) : null,
      timestamp: new Date(row.timestamp).toISOString(),
    }));
  }
}

module.exports = ChatMessage;

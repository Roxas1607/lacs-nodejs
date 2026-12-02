const { query } = require('../config/db');

class Contact {
  static async save(nom, email, message) {
    const result = await query(
      'INSERT INTO contact_messages (nom, email, message) VALUES (?, ?, ?)',
      [nom, email, message]
    );
    return result.affectedRows > 0;
  }

  static async getAll() {
    return query('SELECT * FROM contact_messages ORDER BY created_at DESC');
  }
}

module.exports = Contact;

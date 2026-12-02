const { pool, query } = require('../config/db');

class Task {
  static async getByClient(clientStatusId) {
    return query(
      `
      SELECT t.*, us.nom AS travailleur_nom, us.prenom AS travailleur_prenom
      FROM tasks t
      LEFT JOIN user_status us ON us.id = t.travailleur_status_id
      WHERE t.client_status_id = ?
      ORDER BY t.created_at DESC
    `,
      [clientStatusId]
    );
  }

  static async getByTravailleur(travailleurStatusId) {
    return query(
      `
      SELECT t.*, uc.nom AS client_nom, uc.prenom AS client_prenom
      FROM tasks t
      JOIN user_status uc ON uc.id = t.client_status_id
      WHERE t.travailleur_status_id = ?
      ORDER BY t.created_at DESC
    `,
      [travailleurStatusId]
    );
  }

  static async getPending() {
    return query(`
      SELECT t.*, uc.nom AS client_nom, uc.prenom AS client_prenom
      FROM tasks t
      JOIN user_status uc ON uc.id = t.client_status_id
      WHERE t.statut = 'en_attente' AND t.travailleur_status_id IS NULL
      ORDER BY t.created_at DESC
    `);
  }

  static async getAll() {
    return query(`
      SELECT t.*,
             uc.prenom AS client_prenom, uc.nom AS client_nom,
             ut.prenom AS travailleur_prenom, ut.nom AS travailleur_nom
      FROM tasks t
      JOIN user_status uc ON uc.id = t.client_status_id
      LEFT JOIN user_status ut ON ut.id = t.travailleur_status_id
      ORDER BY t.created_at DESC
    `);
  }

  static async find(taskId) {
    const rows = await query('SELECT * FROM tasks WHERE id = ? LIMIT 1', [taskId]);
    return rows[0] || null;
  }

  static async create(clientStatusId, titre, description) {
    const result = await query(
      'INSERT INTO tasks (client_status_id, titre, description) VALUES (?, ?, ?)',
      [clientStatusId, titre, description || null]
    );
    return result.insertId;
  }

  /**
   * Checklist staff → client ou travailleur (procédure + fallback).
   */
  static async createChecklist({ clientStatusId, travailleurStatusId, titre, description }) {
    const conn = await pool.getConnection();
    try {
      try {
        await conn.execute(
          'CALL sp_create_checklist(?, ?, ?, ?, @p_task_id, @p_error)',
          [clientStatusId, travailleurStatusId || null, titre, description || null]
        );
        const [outRows] = await conn.execute(
          'SELECT @p_task_id AS task_id, @p_error AS error'
        );
        if (outRows[0].error) throw new Error(outRows[0].error);
        return outRows[0].task_id;
      } catch (err) {
        if (!String(err.message).includes('sp_create_checklist') && !String(err.message).includes('PROCEDURE')) {
          throw err;
        }
        const statut = travailleurStatusId ? 'accepte' : 'en_attente';
        const [ins] = await conn.execute(
          `INSERT INTO tasks (client_status_id, travailleur_status_id, titre, description, statut)
           VALUES (?, ?, ?, ?, ?)`,
          [clientStatusId, travailleurStatusId || null, titre, description || null, statut]
        );
        return ins.insertId;
      }
    } finally {
      conn.release();
    }
  }

  static async assign(taskId, travailleurStatusId) {
    const result = await query(
      `UPDATE tasks SET travailleur_status_id = ?, statut = 'accepte'
       WHERE id = ? AND statut = 'en_attente'`,
      [travailleurStatusId, taskId]
    );
    return result.affectedRows > 0;
  }

  static async acceptByTravailleur(taskId, travailleurStatusId) {
    return this.assign(taskId, travailleurStatusId);
  }

  static async refuseByTravailleur(taskId, travailleurStatusId) {
    const result = await query(
      `UPDATE tasks SET travailleur_status_id = ?, statut = 'refuse'
       WHERE id = ? AND statut = 'en_attente' AND travailleur_status_id IS NULL`,
      [travailleurStatusId, taskId]
    );
    return result.affectedRows > 0;
  }

  /** ACK client : accepte / refuse une checklist reçue du staff */
  static async ackByClient(taskId, clientStatusId, accept) {
    const statut = accept ? 'accepte' : 'refuse';
    const result = await query(
      `UPDATE tasks SET statut = ?
       WHERE id = ? AND client_status_id = ? AND statut = 'en_attente'`,
      [statut, taskId, clientStatusId]
    );
    return result.affectedRows > 0;
  }

  /** ACK travailleur déjà assigné */
  static async ackByTravailleur(taskId, travailleurStatusId, accept) {
    if (accept) {
      const result = await query(
        `UPDATE tasks SET statut = 'accepte'
         WHERE id = ? AND travailleur_status_id = ? AND statut IN ('en_attente', 'accepte')`,
        [taskId, travailleurStatusId]
      );
      return result.affectedRows > 0;
    }
    const result = await query(
      `UPDATE tasks SET statut = 'refuse'
       WHERE id = ? AND travailleur_status_id = ?`,
      [taskId, travailleurStatusId]
    );
    return result.affectedRows > 0;
  }

  static async complete(taskId, travailleurStatusId) {
    const result = await query(
      `UPDATE tasks SET statut = 'termine'
       WHERE id = ? AND travailleur_status_id = ? AND statut = 'accepte'`,
      [taskId, travailleurStatusId]
    );
    return result.affectedRows > 0;
  }

  static async updateStatus(taskId, statut) {
    const allowed = ['en_attente', 'accepte', 'termine', 'refuse'];
    if (!allowed.includes(statut)) return false;
    const result = await query('UPDATE tasks SET statut = ? WHERE id = ?', [statut, taskId]);
    return result.affectedRows > 0;
  }

  static async delete(taskId) {
    const result = await query('DELETE FROM tasks WHERE id = ?', [taskId]);
    return result.affectedRows > 0;
  }

  static async getTravailleurs() {
    return query(
      'SELECT id, nom, prenom FROM user_status WHERE statut = "travailleur" AND actif = 1'
    );
  }

  static async getClients() {
    return query(
      'SELECT id, nom, prenom FROM user_status WHERE statut = "client" AND actif = 1'
    );
  }
}

module.exports = Task;

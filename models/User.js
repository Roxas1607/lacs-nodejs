const bcrypt = require('bcryptjs');
const { pool, query } = require('../config/db');

class User {
  static async findByEmail(email) {
    const rows = await query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
    return rows[0] || null;
  }

  static async findById(userId) {
    const rows = await query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
    return rows[0] || null;
  }

  static async getAllUsers() {
    return query(`
      SELECT u.id, u.email, u.created_at,
             us.id AS status_id, us.statut, us.nom, us.prenom, us.actif
      FROM users u
      LEFT JOIN user_status us ON us.user_id = u.id
      ORDER BY u.id, us.statut
    `);
  }

  static async getStatuses(userId, activeOnly = true) {
    let sql = 'SELECT * FROM user_status WHERE user_id = ?';
    if (activeOnly) sql += ' AND actif = 1';
    sql += ' ORDER BY statut';
    return query(sql, [userId]);
  }

  static async getStatus(userId, statut) {
    const rows = await query(
      'SELECT * FROM user_status WHERE user_id = ? AND statut = ? AND actif = 1 LIMIT 1',
      [userId, statut]
    );
    return rows[0] || null;
  }

  static async getStatusById(statusId) {
    const rows = await query('SELECT * FROM user_status WHERE id = ? LIMIT 1', [statusId]);
    return rows[0] || null;
  }

  static async getByStatut(statut) {
    return query(
      'SELECT id, nom, prenom, user_id FROM user_status WHERE statut = ? AND actif = 1 ORDER BY nom, prenom',
      [statut]
    );
  }

  /** Création par le staff root : client, travailleur ou admin (root). */
  static async createByAdmin(email, password, statut, nom, prenom) {
    if (!['client', 'travailleur', 'root'].includes(statut)) {
      throw new Error('Statut invalide (client, travailleur ou admin).');
    }
    if (!email || !password || !nom || !prenom) {
      throw new Error('Tous les champs sont obligatoires.');
    }
    if (String(password).length < 6) {
      throw new Error('Le mot de passe doit faire au moins 6 caractères.');
    }

    const hash = await bcrypt.hash(password, 10);
    const conn = await pool.getConnection();
    try {
      return await this._registerManual(
        conn,
        email.trim().toLowerCase(),
        hash,
        statut,
        nom.trim(),
        prenom.trim()
      );
    } finally {
      conn.release();
    }
  }

  /** Inscription via procédure stockée (fallback transaction JS). */
  static async register(email, password, statut, nom, prenom) {
    if (!['client', 'travailleur'].includes(statut)) {
      throw new Error('Statut invalide pour inscription publique.');
    }

    const hash = await bcrypt.hash(password, 10);
    const conn = await pool.getConnection();

    try {
      const [procs] = await conn.execute(
        `SELECT ROUTINE_NAME FROM information_schema.ROUTINES
         WHERE ROUTINE_SCHEMA = DATABASE() AND ROUTINE_NAME = 'sp_register_user'`
      );

      if (procs.length) {
        await conn.execute(
          'CALL sp_register_user(?, ?, ?, ?, ?, @p_user_id, @p_status_id, @p_error)',
          [email, hash, statut, nom, prenom]
        );
        const [outRows] = await conn.execute(
          'SELECT @p_user_id AS user_id, @p_status_id AS status_id, @p_error AS error'
        );
        const out = outRows[0];
        if (out.error) throw new Error(out.error);
        return { userId: out.user_id, statusId: out.status_id };
      }

      return await this._registerManual(conn, email, hash, statut, nom, prenom);
    } finally {
      conn.release();
    }
  }

  static async _registerManual(conn, email, hash, statut, nom, prenom) {
    await conn.beginTransaction();
    try {
      const [existing] = await conn.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
      let userId;

      if (existing.length) {
        userId = existing[0].id;
        const [st] = await conn.execute(
          'SELECT id FROM user_status WHERE user_id = ? AND statut = ? LIMIT 1',
          [userId, statut]
        );
        if (st.length) throw new Error('Ce compte possède déjà ce statut.');
      } else {
        const [ins] = await conn.execute(
          'INSERT INTO users (email, password_hash) VALUES (?, ?)',
          [email, hash]
        );
        userId = ins.insertId;
      }

      const [stIns] = await conn.execute(
        'INSERT INTO user_status (user_id, statut, nom, prenom) VALUES (?, ?, ?, ?)',
        [userId, statut, nom, prenom]
      );
      await conn.commit();
      return { userId, statusId: stIns.insertId };
    } catch (e) {
      await conn.rollback();
      throw e;
    }
  }

  static async authenticate(email, password, statut) {
    const user = await this.findByEmail(email);
    if (!user) return null;

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return null;

    const status = await this.getStatus(user.id, statut);
    if (!status) return null;

    return {
      user_id: user.id,
      email: user.email,
      user_status_id: status.id,
      statut: status.statut,
      nom: status.nom,
      prenom: status.prenom,
    };
  }

  static async addStatus(userId, statut, nom, prenom) {
    if (statut === 'root') throw new Error('Le statut root ne peut pas être ajouté depuis le profil.');
    if (await this.getStatus(userId, statut)) {
      throw new Error('Ce statut existe déjà sur votre compte.');
    }
    const result = await query(
      'INSERT INTO user_status (user_id, statut, nom, prenom) VALUES (?, ?, ?, ?)',
      [userId, statut, nom, prenom]
    );
    return result.insertId;
  }

  static async updateStatusProfile(statusId, nom, prenom) {
    const result = await query('UPDATE user_status SET nom = ?, prenom = ? WHERE id = ?', [
      nom,
      prenom,
      statusId,
    ]);
    return result.affectedRows > 0;
  }

  static async deactivateStatus(statusId, userId) {
    const result = await query(
      'UPDATE user_status SET actif = 0 WHERE id = ? AND user_id = ?',
      [statusId, userId]
    );
    return result.affectedRows > 0;
  }

  static async updateEmail(userId, email) {
    const existing = await this.findByEmail(email);
    if (existing && existing.id !== userId) {
      throw new Error('Cet email est déjà utilisé.');
    }
    const result = await query('UPDATE users SET email = ? WHERE id = ?', [email, userId]);
    return result.affectedRows > 0;
  }

  static async updatePassword(userId, currentPassword, newPassword) {
    const user = await this.findById(userId);
    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      throw new Error('Mot de passe actuel incorrect.');
    }
    const hash = await bcrypt.hash(newPassword, 10);
    const result = await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, userId]);
    return result.affectedRows > 0;
  }
}

module.exports = User;

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

async function main() {
  const p = await mysql.createPool({
    host: '127.0.0.1',
    user: 'root',
    password: '',
    database: 'lack_db',
    multipleStatements: true,
  });

  const hash = await bcrypt.hash('root1234', 10);

  await p.execute(
    `INSERT INTO users (email, password_hash)
     SELECT 'admin@lacs.local', ? FROM DUAL
     WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@lacs.local')`,
    [hash]
  );
  await p.execute('UPDATE users SET password_hash = ? WHERE email = ?', [hash, 'admin@lacs.local']);

  const [users] = await p.execute("SELECT id FROM users WHERE email = 'admin@lacs.local'");
  const uid = users[0].id;
  await p.execute(
    `INSERT INTO user_status (user_id, statut, nom, prenom, actif)
     SELECT ?, 'root', 'Admin', 'Root', 1 FROM DUAL
     WHERE NOT EXISTS (SELECT 1 FROM user_status WHERE user_id = ? AND statut = 'root')`,
    [uid, uid]
  );
  console.log('Root prêt: admin@lacs.local / root1234');

  await p.query('DROP PROCEDURE IF EXISTS sp_register_user');
  await p.query('DROP PROCEDURE IF EXISTS sp_create_checklist');

  await p.query(`
CREATE PROCEDURE sp_register_user(
    IN p_email VARCHAR(250),
    IN p_password_hash VARCHAR(255),
    IN p_statut ENUM('client', 'travailleur', 'root'),
    IN p_nom VARCHAR(100),
    IN p_prenom VARCHAR(100),
    OUT p_user_id INT,
    OUT p_status_id INT,
    OUT p_error VARCHAR(255)
)
BEGIN
    DECLARE v_existing_id INT DEFAULT NULL;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_error = 'Erreur SQL lors de l''inscription';
        SET p_user_id = NULL;
        SET p_status_id = NULL;
    END;

    SET p_error = NULL;
    SET p_user_id = NULL;
    SET p_status_id = NULL;

    IF p_statut NOT IN ('client', 'travailleur') THEN
        SET p_error = 'Statut invalide pour inscription publique';
    ELSE
        START TRANSACTION;
        SELECT id INTO v_existing_id FROM users WHERE email = p_email LIMIT 1;

        IF v_existing_id IS NOT NULL THEN
            IF EXISTS (
                SELECT 1 FROM user_status
                WHERE user_id = v_existing_id AND statut = p_statut
            ) THEN
                SET p_error = 'Ce compte possède déjà ce statut';
                ROLLBACK;
            ELSE
                SET p_user_id = v_existing_id;
                INSERT INTO user_status (user_id, statut, nom, prenom)
                VALUES (p_user_id, p_statut, p_nom, p_prenom);
                SET p_status_id = LAST_INSERT_ID();
                COMMIT;
            END IF;
        ELSE
            INSERT INTO users (email, password_hash) VALUES (p_email, p_password_hash);
            SET p_user_id = LAST_INSERT_ID();
            INSERT INTO user_status (user_id, statut, nom, prenom)
            VALUES (p_user_id, p_statut, p_nom, p_prenom);
            SET p_status_id = LAST_INSERT_ID();
            COMMIT;
        END IF;
    END IF;
END`);

  await p.query(`
CREATE PROCEDURE sp_create_checklist(
    IN p_client_status_id INT,
    IN p_travailleur_status_id INT,
    IN p_titre VARCHAR(255),
    IN p_description TEXT,
    OUT p_task_id INT,
    OUT p_error VARCHAR(255)
)
BEGIN
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_error = 'Erreur SQL lors de la création du checklist';
        SET p_task_id = NULL;
    END;

    SET p_error = NULL;
    SET p_task_id = NULL;

    IF p_client_status_id IS NULL THEN
        SET p_error = 'Destinataire client requis';
    ELSE
        START TRANSACTION;
        INSERT INTO tasks (client_status_id, travailleur_status_id, titre, description, statut)
        VALUES (
            p_client_status_id,
            p_travailleur_status_id,
            p_titre,
            p_description,
            IF(p_travailleur_status_id IS NULL, 'en_attente', 'accepte')
        );
        SET p_task_id = LAST_INSERT_ID();
        COMMIT;
    END IF;
END`);

  console.log('Procédures sp_register_user + sp_create_checklist OK');
  await p.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

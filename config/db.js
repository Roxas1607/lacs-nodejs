const mysql = require('mysql2/promise');
const config = require('./database');

const pool = mysql.createPool(config);

async function query(sql, params) {
  try {
    const [rows] = await pool.execute(sql, params);
    return rows;
  } catch (err) {
    console.error('[DB]', err.message);
    throw err;
  }
}

async function callProcedure(name, params = []) {
  const placeholders = params.map(() => '?').join(', ');
  const sql = `CALL ${name}(${placeholders})`;
  try {
    const [result] = await pool.execute(sql, params);
    // CALL returns [rows, ...] — first element is result set(s)
    return Array.isArray(result) ? result[0] : result;
  } catch (err) {
    console.error('[DB PROC]', name, err.message);
    throw err;
  }
}

module.exports = { pool, query, callProcedure };

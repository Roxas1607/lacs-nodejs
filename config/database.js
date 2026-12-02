module.exports = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'lack_db',
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,
};

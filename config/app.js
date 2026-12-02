module.exports = {
  port: Number(process.env.PORT) || 3001,
  sessionSecret: process.env.SESSION_SECRET || 'lacs-nodejs-secret-change-me',
  appName: 'LACS Node.js',
};

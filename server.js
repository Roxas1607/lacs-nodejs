const path = require('path');
const http = require('http');
const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const { Server } = require('socket.io');

const appConfig = require('./config/app');
const { pool } = require('./config/db');
const { attachUser } = require('./middleware/auth');
const routes = require('./routes');
const { initSocket } = require('./socket');
const ChatMessage = require('./models/ChatMessage');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.set('io', io);
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    secret: appConfig.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 8 },
  })
);
app.use(flash());
app.use(attachUser);

app.use((req, res, next) => {
  res.locals.appName = appConfig.appName;
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'Serveur LACS Node.js actif', db: 'lack_db' });
});

app.get('/api/messages/:room', async (req, res) => {
  try {
    const messages = await ChatMessage.getByRoom(req.params.room);
    res.json(messages);
  } catch {
    res.json([]);
  }
});

app.use(routes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).render('pages/error', {
    title: 'Erreur',
    message: 'Une erreur serveur est survenue.',
  });
});

initSocket(io);

async function start() {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('MySQL lack_db : OK');
  } catch (err) {
    console.error('MySQL indisponible :', err.message);
    console.error('Vérifiez WAMP/MySQL et la base lack_db.');
  }

  server.listen(appConfig.port, () => {
    console.log(`LACS Node.js → http://localhost:${appConfig.port}`);
  });
}

start();

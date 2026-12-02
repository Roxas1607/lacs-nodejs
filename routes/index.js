const express = require('express');
const home = require('../controllers/homeController');
const auth = require('../controllers/authController');
const contact = require('../controllers/contactController');
const profile = require('../controllers/profileController');
const tasks = require('../controllers/taskController');
const admin = require('../controllers/adminController');
const chat = require('../controllers/chatController');
const { requireGuest, requireLogin, requireStatut } = require('../middleware/auth');

const router = express.Router();

router.get('/', home.home);

router.get('/login', requireGuest, auth.showLogin);
router.post('/login', requireGuest, auth.login);
router.get('/register', requireGuest, auth.showRegister);
router.post('/register', requireGuest, auth.register);
router.get('/logout', auth.logout);

router.get('/contact', contact.show);
router.post('/contact', contact.submit);

router.get('/profile', requireLogin, profile.show);
router.post('/profile', requireLogin, profile.update);

router.get('/tasks', requireLogin, requireStatut('client', 'travailleur', 'root'), tasks.list);
router.post('/tasks/action', requireLogin, requireStatut('client', 'travailleur', 'root'), tasks.action);
router.get('/tasks/create', requireLogin, requireStatut('client'), tasks.showCreate);
router.post('/tasks/create', requireLogin, requireStatut('client'), tasks.create);

router.get(
  '/checklist/create',
  requireLogin,
  requireStatut('root'),
  tasks.showChecklist
);
router.post(
  '/checklist/create',
  requireLogin,
  requireStatut('root'),
  tasks.createChecklist
);

router.get('/admin', requireLogin, requireStatut('root'), admin.dashboard);
router.post('/admin/action', requireLogin, requireStatut('root'), admin.action);

router.get('/chat', requireLogin, chat.show);

module.exports = router;

const User = require('../models/User');

exports.showLogin = (req, res) => {
  res.render('pages/login', { title: 'Connexion' });
};

exports.login = async (req, res) => {
  try {
    const { email, password, statut } = req.body;
    const sessionUser = await User.authenticate(email, password, statut);

    if (!sessionUser) {
      return res.render('pages/login', {
        title: 'Connexion',
        error: 'Identifiants ou statut incorrects.',
        email,
        statut,
      });
    }

    req.session.user = sessionUser;
    req.session.user_status_id = sessionUser.user_status_id;
    req.flash('success', `Bienvenue ${sessionUser.prenom} !`);
    res.redirect('/');
  } catch (err) {
    console.error(err);
    res.render('pages/login', {
      title: 'Connexion',
      error: 'Erreur lors de la connexion.',
    });
  }
};

exports.showRegister = (req, res) => {
  const statut = ['client', 'travailleur'].includes(req.query.statut)
    ? req.query.statut
    : 'client';
  res.render('pages/register', { title: 'Inscription', statut });
};

exports.register = async (req, res) => {
  const { email, password, nom, prenom, statut } = req.body;
  const safeStatut = ['client', 'travailleur'].includes(statut) ? statut : 'client';

  try {
    await User.register(email, password, safeStatut, nom, prenom);
    req.flash('success', 'Inscription réussie. Vous pouvez vous connecter.');
    res.redirect('/login');
  } catch (err) {
    res.render('pages/register', {
      title: 'Inscription',
      statut: safeStatut,
      error: err.message || 'Erreur lors de l\'inscription.',
    });
  }
};

exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
};

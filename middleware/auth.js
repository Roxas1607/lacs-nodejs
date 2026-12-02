function attachUser(req, res, next) {
  res.locals.user = req.session.user || null;
  res.locals.isLoggedIn = Boolean(req.session.user_status_id);
  res.locals.flashSuccess = req.flash('success');
  res.locals.flashError = req.flash('error');
  next();
}

function requireGuest(req, res, next) {
  if (req.session.user_status_id) return res.redirect('/');
  next();
}

function requireLogin(req, res, next) {
  if (!req.session.user_status_id) {
    req.flash('error', 'Veuillez vous connecter.');
    return res.redirect('/login');
  }
  next();
}

function requireStatut(...statuts) {
  return (req, res, next) => {
    if (!req.session.user || !statuts.includes(req.session.user.statut)) {
      req.flash('error', 'Accès non autorisé.');
      return res.redirect('/');
    }
    next();
  };
}

module.exports = { attachUser, requireGuest, requireLogin, requireStatut };

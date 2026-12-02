const User = require('../models/User');

exports.show = async (req, res) => {
  const tab = req.query.tab || 'profil';
  const user = req.session.user;
  const account = await User.findById(user.user_id);
  const statuses = await User.getStatuses(user.user_id, false);

  res.render('pages/profile', {
    title: 'Mon profil',
    tab,
    account,
    statuses,
    currentStatusId: req.session.user_status_id,
  });
};

exports.update = async (req, res) => {
  const user = req.session.user;
  const action = req.body.action;
  const tab = req.body.tab || 'profil';

  try {
    if (action === 'update_profile') {
      await User.updateStatusProfile(req.session.user_status_id, req.body.nom, req.body.prenom);
      req.session.user.nom = req.body.nom;
      req.session.user.prenom = req.body.prenom;
      req.flash('success', 'Profil mis à jour.');
    } else if (action === 'update_email') {
      await User.updateEmail(user.user_id, req.body.email);
      req.session.user.email = req.body.email;
      req.flash('success', 'Email mis à jour.');
    } else if (action === 'update_password') {
      if (req.body.new_password !== req.body.confirm_password) {
        throw new Error('Les mots de passe ne correspondent pas.');
      }
      if ((req.body.new_password || '').length < 8) {
        throw new Error('Le mot de passe doit faire au moins 8 caractères.');
      }
      await User.updatePassword(user.user_id, req.body.current_password, req.body.new_password);
      req.flash('success', 'Mot de passe mis à jour.');
    } else if (action === 'add_status') {
      await User.addStatus(user.user_id, req.body.statut, req.body.nom, req.body.prenom);
      req.flash('success', 'Statut ajouté.');
    } else if (action === 'deactivate_status') {
      await User.deactivateStatus(Number(req.body.status_id), user.user_id);
      req.flash('success', 'Statut désactivé.');
    }
  } catch (err) {
    req.flash('error', err.message || 'Erreur de mise à jour.');
  }

  res.redirect(`/profile?tab=${encodeURIComponent(tab)}`);
};

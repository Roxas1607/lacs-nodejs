const Contact = require('../models/Contact');

exports.show = (req, res) => {
  res.render('pages/contact', { title: 'Contact' });
};

exports.submit = async (req, res) => {
  try {
    const { nom, email, message } = req.body;
    if (!nom || !email || !message) {
      return res.render('pages/contact', {
        title: 'Contact',
        error: 'Tous les champs sont obligatoires.',
      });
    }
    await Contact.save(nom, email, message);
    req.flash('success', 'Message envoyé. Merci !');
    res.redirect('/contact');
  } catch (err) {
    console.error(err);
    res.render('pages/contact', {
      title: 'Contact',
      error: 'Impossible d\'enregistrer le message.',
    });
  }
};

const Task = require('../models/Task');
const User = require('../models/User');
const Contact = require('../models/Contact');

exports.dashboard = async (req, res) => {
  const pending = await Task.getPending();
  const tasks = await Task.getAll();
  const users = await User.getAllUsers();
  const messages = await Contact.getAll();
  const travailleurs = await Task.getTravailleurs();

  res.render('pages/admin', {
    title: 'Administration',
    pending,
    tasks,
    users,
    messages,
    travailleurs,
  });
};

exports.action = async (req, res) => {
  const { action, task_id } = req.body;
  const taskId = Number(task_id);
  const io = req.app.get('io');

  try {
    if (action === 'creer_utilisateur') {
      const { email, password, nom, prenom, statut } = req.body;
      await User.createByAdmin(email, password, statut, nom, prenom);
      const label = statut === 'root' ? 'admin' : statut;
      req.flash('success', `Compte ${label} créé : ${email}`);
      return res.redirect('/admin');
    }

    const task = await Task.find(taskId);
    if (!task && action !== 'noop') throw new Error('Tâche introuvable.');

    if (action === 'assigner') {
      const travailleurId = Number(req.body.travailleur_id);
      const ok = await Task.assign(taskId, travailleurId);
      if (!ok) throw new Error('Assignation impossible.');
      const tr = await User.getStatusById(travailleurId);
      if (io) {
        io.to(`user_${travailleurId}`).emit('task_assigned', {
          taskId,
          titre: task.titre,
          travailleurId,
          travailleurNom: tr ? `${tr.prenom} ${tr.nom}` : '',
          timestamp: new Date().toISOString(),
        });
      }
      req.flash('success', 'Travailleur assigné.');
    } else if (action === 'changer_statut') {
      await Task.updateStatus(taskId, req.body.nouveau_statut);
      if (io) {
        io.to(`user_${task.client_status_id}`).emit('task_updated', {
          taskId,
          statut: req.body.nouveau_statut,
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        io.to('root').emit('task_updated', {
          taskId,
          statut: req.body.nouveau_statut,
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
      }
      req.flash('success', 'Statut mis à jour.');
    } else if (action === 'supprimer') {
      await Task.delete(taskId);
      req.flash('success', 'Tâche supprimée.');
    }
  } catch (err) {
    req.flash('error', err.message || 'Erreur admin.');
  }

  res.redirect('/admin');
};

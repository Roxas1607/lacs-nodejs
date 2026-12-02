const Task = require('../models/Task');
const User = require('../models/User');

function emitTask(io, event, room, payload) {
  if (!io) return;
  if (room) io.to(room).emit(event, payload);
  else io.emit(event, payload);
}

exports.list = async (req, res) => {
  const role = req.session.user.statut;
  const statusId = req.session.user_status_id;
  let tasks = [];
  let pending = [];

  if (role === 'client') {
    tasks = await Task.getByClient(statusId);
  } else if (role === 'travailleur') {
    tasks = await Task.getByTravailleur(statusId);
    pending = await Task.getPending();
  } else if (role === 'root') {
    tasks = await Task.getAll();
    pending = await Task.getPending();
  }

  res.render('pages/tasks', {
    title: 'Tâches / To-do',
    role,
    tasks,
    pending,
  });
};

exports.showCreate = (req, res) => {
  res.render('pages/task-create', { title: 'Nouvelle demande' });
};

exports.create = async (req, res) => {
  try {
    const { titre, description } = req.body;
    const clientId = req.session.user_status_id;
    const taskId = await Task.create(clientId, titre, description);
    const io = req.app.get('io');
    emitTask(io, 'new_task', 'travailleurs', {
      taskId,
      titre,
      clientNom: `${req.session.user.prenom} ${req.session.user.nom}`,
      clientId,
      timestamp: new Date().toISOString(),
    });
    emitTask(io, 'new_task', 'root', {
      taskId,
      titre,
      clientNom: `${req.session.user.prenom} ${req.session.user.nom}`,
      clientId,
      timestamp: new Date().toISOString(),
    });
    req.flash('success', 'Demande envoyée.');
    res.redirect('/tasks');
  } catch (err) {
    console.error(err);
    res.render('pages/task-create', {
      title: 'Nouvelle demande',
      error: 'Impossible de créer la demande.',
    });
  }
};

exports.action = async (req, res) => {
  const role = req.session.user.statut;
  const statusId = req.session.user_status_id;
  const taskId = Number(req.body.task_id);
  const action = req.body.action;
  const io = req.app.get('io');

  try {
    const task = await Task.find(taskId);
    if (!task) throw new Error('Tâche introuvable.');

    if (role === 'travailleur') {
      if (action === 'accepter') {
        await Task.acceptByTravailleur(taskId, statusId);
        emitTask(io, 'task_updated', `user_${task.client_status_id}`, {
          taskId,
          statut: 'accepte',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        emitTask(io, 'task_updated', 'root', {
          taskId,
          statut: 'accepte',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        req.flash('success', 'Tâche acceptée (ACK).');
      } else if (action === 'refuser') {
        await Task.refuseByTravailleur(taskId, statusId);
        emitTask(io, 'task_updated', `user_${task.client_status_id}`, {
          taskId,
          statut: 'refuse',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        emitTask(io, 'task_updated', 'root', {
          taskId,
          statut: 'refuse',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        req.flash('success', 'Tâche refusée.');
      } else if (action === 'terminer') {
        await Task.complete(taskId, statusId);
        emitTask(io, 'task_updated', `user_${task.client_status_id}`, {
          taskId,
          statut: 'termine',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        emitTask(io, 'task_updated', 'root', {
          taskId,
          statut: 'termine',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        req.flash('success', 'Tâche terminée.');
      } else if (action === 'ack_ok') {
        await Task.ackByTravailleur(taskId, statusId, true);
        emitTask(io, 'task_updated', 'root', {
          taskId,
          statut: 'accepte',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        req.flash('success', 'ACK envoyé au staff.');
      } else if (action === 'ack_ko') {
        await Task.ackByTravailleur(taskId, statusId, false);
        emitTask(io, 'task_updated', 'root', {
          taskId,
          statut: 'refuse',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        req.flash('success', 'Refus (ACK) envoyé au staff.');
      }
    } else if (role === 'client') {
      if (action === 'ack_ok') {
        await Task.ackByClient(taskId, statusId, true);
        emitTask(io, 'task_updated', 'root', {
          taskId,
          statut: 'accepte',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        req.flash('success', 'Checklist acceptée (ACK).');
      } else if (action === 'ack_ko') {
        await Task.ackByClient(taskId, statusId, false);
        emitTask(io, 'task_updated', 'root', {
          taskId,
          statut: 'refuse',
          titre: task.titre,
          timestamp: new Date().toISOString(),
        });
        req.flash('success', 'Checklist refusée.');
      }
    } else if (role === 'root' && action === 'supprimer') {
      await Task.delete(taskId);
      req.flash('success', 'Tâche supprimée.');
    }
  } catch (err) {
    req.flash('error', err.message || 'Action impossible.');
  }

  res.redirect('/tasks');
};

exports.showChecklist = async (req, res) => {
  const clients = await Task.getClients();
  const travailleurs = await Task.getTravailleurs();
  res.render('pages/checklist-create', {
    title: 'Envoyer un checklist',
    clients,
    travailleurs,
  });
};

exports.createChecklist = async (req, res) => {
  try {
    const { cible_type, cible_id, titre, description } = req.body;
    const targetId = Number(cible_id);
    if (!titre || !targetId) throw new Error('Titre et destinataire obligatoires.');

    let clientStatusId;
    let travailleurStatusId = null;

    if (cible_type === 'client') {
      clientStatusId = targetId;
    } else if (cible_type === 'travailleur') {
      // Le staff (root) est l'émetteur côté client_status_id (contrainte NOT NULL)
      clientStatusId = req.session.user_status_id;
      travailleurStatusId = targetId;
    } else {
      throw new Error('Type de destinataire invalide.');
    }

    const taskId = await Task.createChecklist({
      clientStatusId,
      travailleurStatusId,
      titre,
      description,
    });

    const io = req.app.get('io');
    const payload = {
      taskId,
      titre,
      timestamp: new Date().toISOString(),
    };

    if (cible_type === 'client') {
      emitTask(io, 'task_assigned', `user_${targetId}`, {
        ...payload,
        travailleurId: targetId,
        travailleurNom: 'Checklist staff',
      });
    } else {
      emitTask(io, 'task_assigned', `user_${targetId}`, {
        ...payload,
        travailleurId: targetId,
        travailleurNom: 'Checklist staff',
      });
    }

    req.flash('success', 'Checklist transmis. En attente d\'ACK.');
    res.redirect('/admin');
  } catch (err) {
    const clients = await Task.getClients();
    const travailleurs = await Task.getTravailleurs();
    res.render('pages/checklist-create', {
      title: 'Envoyer un checklist',
      clients,
      travailleurs,
      error: err.message || 'Erreur.',
    });
  }
};

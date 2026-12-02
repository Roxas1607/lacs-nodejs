# LACS — Application Node.js (1ère partie)

Application web dynamique **3 tiers** en Node.js, branchée sur la **même base MySQL** que le projet PHP `lack` (`lack_db`).

## Stack

| Couche | Techno |
|--------|--------|
| Présentation | Express + **Pug** + Bootstrap 5 |
| Métier | Controllers (`controllers/`) |
| Données | Models + MySQL (`lack_db`) + procédures stockées |
| Temps réel | **Socket.io** (chat + notifs todos) |

## Prérequis

1. WAMP / MySQL démarré
2. Base `lack_db` déjà créée (scripts dans `../lack/database/`)
3. Node.js installé

## Installation

```bash
cd C:\wamp64\www\nodejs
npm install
```

Importer les procédures (optionnel mais recommandé pour la grille) :

```bash
mysql -u root lack_db < database\005_procedures.sql
```

Ou via phpMyAdmin : exécuter le fichier `database/005_procedures.sql`.

## Démarrage

```bash
npm start
```

Ouvrir : http://localhost:3001

> Port **3001** par défaut (le projet PHP `lack` utilise souvent le 3000 pour Socket.io).

## Compte staff (root)

Si déjà créé via le projet `lack` :

- Email : `admin@lacs.local`
- Mot de passe : celui défini (souvent `root1234` via `lack/database/reset_root.php`)
- Statut à la connexion : **Root**

Pour réinitialiser le root depuis PHP :

```bash
php C:\wamp64\www\lack\database\reset_root.php
```

## Fonctionnalités

- Inscription **client** / **travailleur** (procédure `sp_register_user`)
- Connexion login + password + statut
- Update profil / email / mot de passe
- Todos : client crée une demande ; travailleur ACK ; staff assigne
- Staff envoie un **checklist** à un client ou un travailleur + **ACK**
- Chat en ligne Socket.io
- Contact (messages en DB)

## Structure 3 tiers

```
nodejs/
  views/          → présentation (Pug)
  controllers/    → logique métier / HTTP
  models/         → accès MySQL
  config/         → DB lack_db (identique à lack)
  socket/         → Socket.io
  database/       → procédures stockées
```

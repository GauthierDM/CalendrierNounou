# Planning de garde

Appli web installable (PWA) : les parents saisissent les horaires de garde, la nounou les consulte sur son téléphone. Fonctionne hors ligne.

## Démarrer (Windows, PowerShell)

```powershell
npm install
npm run dev        # http://localhost:5173
npm test           # tests unitaires (Vitest)
npm run build      # build de production dans dist/
```

Sans fichier `.env.local`, l'appli reste sur le téléphone (aucune synchronisation). Pour la brancher sur Supabase, copier `.env.example` en `.env.local` et y mettre le Project URL et la clé **Publishable** (jamais la clé secret).

## Serveur partagé (Supabase)

1. Créer un projet (région Europe), puis **Authentication › Sign In / Providers › Allow anonymous sign-ins**.
2. **SQL Editor** : coller `supabase/001_init.sql` puis **Run** (rejouable sans risque).
3. Personne n'a d'e-mail ni de mot de passe : chaque téléphone reçoit une session anonyme.
   Le parent crée le planning, puis envoie un code à 6 caractères à la nounou et au second parent (« J'ai un code »).
4. Téléphone perdu : un parent génère un nouveau code dans l'onglet Compte.

Synchronisation : chaque écriture va d'abord dans IndexedDB et dans une file d'envoi (outbox), puis part vers Supabase dès que le réseau est là. Ensuite le foyer entier est rechargé (il est petit). Les autres téléphones sont prévenus en temps réel. En cas de conflit, la dernière écriture gagne. Les droits (nounou en lecture, congés réservés à la nounou, codes invisibles) sont garantis côté serveur par les règles RLS.

## Architecture hexagonale

```
src/
  domain/          Règles métier pures, sans React ni stockage
    time/          IsoDate (jour civil), TimeOfDay (minutes depuis minuit)
    calendar/      Jours fériés français (calcul local de Pâques), jours ouvrés
    model/         Shift (journée de garde), Absence, Member
    rules/         Plafonds assistante maternelle : 45 h, 48 h, repos de 11 h
  application/
    ports/         Interfaces que l'infrastructure implémente (repositories, ids)
    services/      PlanningNotifier, HouseholdSync (outbox puis rechargement)
    useCases/      PlanShift, CopyWeek, DeclareAbsence, JoinHousehold…
  infrastructure/  Adaptateurs : IndexedDB (Dexie), mémoire (tests), ids
    sync/          Supabase, file d'envoi, décorateurs qui enregistrent les écritures
  ui/              React : écrans, composants, racine de composition
tests/             Tests du domaine, des cas d'usage et de la persistance
```

Règle de dépendance : `ui` → `application` → `domain`, et `infrastructure` implémente les ports d'`application`. Le domaine n'importe rien d'autre.

## Mise en ligne sur GitHub Pages

1. Sur GitHub : **Settings › Pages › Source : GitHub Actions**.
2. Chaque push sur `main` lance les tests, le build et le déploiement (`.github/workflows/deploy.yml`).
3. **Settings › Secrets and variables › Actions › Variables** : créer `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
4. L'appli est servie sur `https://gauthierdm.github.io/CalendrierNounou/`.

## Installer l'appli sur un téléphone

- **iPhone (Safari)** : ouvrir le lien, bouton Partager, « Sur l'écran d'accueil ».
- **Android (Chrome)** : ouvrir le lien, menu ⋮, « Installer l'application ».

## Feuille de route

- [x] Socle : domaine, stockage hors ligne, vue mois, saisie d'une journée
- [x] Premier lancement (prénoms, panel de couleurs) et vue semaine avec alertes
- [x] Congés et absences, notifications entre parents
- [x] Synchronisation (Supabase), code d'invitation de la nounou
- [ ] Notifications push quand l'appli est fermée

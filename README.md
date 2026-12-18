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
5. Plusieurs familles : une nounou peut rejoindre plusieurs plannings (Compte › Ajouter une famille avec un code) et passer de l'un à l'autre. Chaque famille a sa propre base locale ; les plafonds d'heures se calculent par famille.

Synchronisation : chaque écriture va d'abord dans IndexedDB et dans une file d'envoi (outbox), puis part vers Supabase dès que le réseau est là. Ensuite le foyer entier est rechargé (il est petit). Les autres téléphones sont prévenus en temps réel. En cas de conflit, la dernière écriture gagne. Les droits (nounou en lecture, congés réservés à la nounou, codes invisibles) sont garantis côté serveur par les règles RLS.

## Architecture hexagonale

```
src/
  domain/          Règles métier pures, sans React ni stockage
    time/          IsoDate (jour civil), TimeOfDay (minutes depuis minuit)
    calendar/      Jours fériés français (calcul local de Pâques), jours ouvrés
    model/         Shift (journée de garde), Absence, Member
    rules/         CCN IDCC 3239 : 45 h, 48 h par semaine, repos de 11 h, congés, absences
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
3. **Settings › Secrets and variables › Actions › Variables** : créer `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` et (pour les notifications) `VITE_VAPID_PUBLIC_KEY`.
4. L'appli est servie sur `https://gauthierdm.github.io/CalendrierNounou/`.

## Installer l'appli sur un téléphone

L'appli affiche elle-même une carte « Installer l'application » (accueil, haut du planning, onglet Compte).

- **Android (Chrome)** : bouton « Installer » de la carte, ou menu ⋮ › « Installer l'application ».
- **iPhone (Safari)** : Partager › « Sur l'écran d'accueil » › Ajouter. Sur iPhone, l'appli installée ne partage pas les données de Safari : installer **avant** de rejoindre le planning, puis l'ouvrir depuis l'icône.

## Notifications push (téléphone qui sonne, appli fermée)

Facultatif : sans clé VAPID, les changements restent visibles dans l'onglet Activité. Sur iPhone, elles ne marchent que dans l'appli installée (iOS 16.4+).

1. Sur le PC : `npx web-push generate-vapid-keys`. Garder la clé **privée** pour soi (jamais dans le code ni dans Git).
2. Clé **publique** : ligne `VITE_VAPID_PUBLIC_KEY=...` dans `.env.local`, et variable GitHub `VITE_VAPID_PUBLIC_KEY`.
3. Supabase › SQL Editor : rejouer `supabase/001_init.sql` (crée `push_subscriptions`).
4. Supabase › Edge Functions › Deploy a new function › Via Editor : nom `send-push`, coller `supabase/functions/send-push/index.ts`, désactiver **Verify JWT**.
5. Edge Functions › Secrets : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_WEBHOOK_SECRET` (un mot de passe long inventé), `APP_URL` (`https://gauthierdm.github.io/CalendrierNounou/`).
6. Database › Webhooks › Create : table `notifications`, événement **Insert**, type **Supabase Edge Functions**, fonction `send-push`, en-tête HTTP `x-push-secret` = la valeur de `PUSH_WEBHOOK_SECRET`.
7. Dans l'appli : onglet Activité ou Compte › « Activer les notifications ».

## Règles légales

Bouton **i** à côté des flèches du planning : résumé de la convention collective IDCC 3239, section par section, avec un lien Légifrance par article. L'appli refuse une journée qui ferait dépasser 48 h dans la semaine (choix du foyer, plus strict que la moyenne sur 4 mois de l'art. 96.3) ou laisserait moins de 11 h de repos (art. 96.1), et avertit au-delà de 45 h (heures majorées, art. 110.1).

## Feuille de route

- [x] Socle : domaine, stockage hors ligne, vue mois, saisie d'une journée
- [x] Premier lancement (prénoms, panel de couleurs) et vue semaine avec alertes
- [x] Congés et absences, notifications entre parents
- [x] Synchronisation (Supabase), code d'invitation de la nounou
- [x] Règles légales (bouton i), compteurs de congés et d'absences
- [x] Plusieurs familles pour une même nounou
- [x] Installation sur l'écran d'accueil, choix de couleur du second parent
- [x] Notifications push quand l'appli est fermée (réglage Supabase ci-dessus)

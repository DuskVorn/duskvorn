# Audit de préparation concurrentielle — DuskVorn face à X

> Audit documentaire du dépôt, pas audit de production ni test utilisateur. Les statuts ci-dessous décrivent uniquement les éléments explicitement documentés dans le code et les matrices de parité.

**Référence Git :** `main` au commit `95b55ba7902b12adb75323f04a114a78a9bfb9fa`  
**Date de l'audit :** 31 décembre 2026  
**Suivi :** [Issue #172 — Strategic roadmap](https://github.com/DuskVorn/duskvorn/issues/172)

## 1. Synthèse exécutive

DuskVorn a déjà un périmètre fonctionnel large : réseau social, recherche avancée, communautés, listes, messages, appels, salons Live, musique, outils professionnels, opportunités et marketplace. Son architecture partagée Web/Android/iOS est un atout.

La priorité n'est pas d'ajouter une longue liste de fonctionnalités supplémentaires. Elle est de rendre les parcours existants complets, fiables, cohérents et mesurables sur chaque plateforme, puis de choisir quelques différenciateurs réellement meilleurs que ceux de X.

### Ce qui est déjà documenté

- Backend commun REST et Socket.IO, PostgreSQL/Prisma, Redis et stockage média.
- Catalogue de 49 langues et contrôles de cohérence de localisation.
- Recherche avancée documentée avec huit catégories et pagination.
- Outils de création et de monétisation, avec certaines limites liées aux règles des stores.
- Systèmes de blocage, signalement, modération, appel et journal d'audit.
- Discover dispose d'un moteur backend de classement, diversité et télémétrie.

### Ce qui empêche de considérer le produit comme prêt à rivaliser à grande échelle

- Les applications natives sont encore en développement et leurs propres matrices listent des écarts.
- Discover est documenté comme Web-only.
- DuskVorn AI est temporairement indisponible.
- Les replays Live sont bloqués tant que le stockage Egress n'est pas configuré.
- Plusieurs vérifications nécessitent encore de vrais appareils, des comptes de fournisseurs ou des services externes.
- Le dépôt seul ne permet pas de conclure sur la rétention, la qualité du classement, la disponibilité réelle ou la satisfaction des utilisateurs.

## 2. Matrice de préparation

| Domaine | État observé dans le dépôt | Priorité | Preuve à obtenir |
| --- | --- | --- | --- |
| Réseau social et interactions | Fonctionnalités principales documentées sur Web et clients natifs | P0 | Tests de parcours sur les trois plateformes |
| Recherche avancée | Contrat commun documenté, catégories et pagination | P1 | Pertinence, latence et qualité multilingue sur données représentatives |
| Discover | Moteur backend documenté ; surface Web uniquement | P1 | Expérience native, contrôles utilisateur, mesures de diversité |
| Messagerie | Temps réel et médias ; écarts de pièces jointes en groupe sur Android | P1 | Tests de livraison, reconnexion et médias sur appareils |
| Audio/vidéo 1:1 | WebRTC et infrastructure de signalisation documentés | P1 | Tests réseau réel, arrière-plan et reconnexion |
| DuskVorn Live | Salons, rôles et modération documentés ; replay non configuré | P1 | Egress réel, nettoyage, limites de participants et tests de charge |
| Créateurs | Studio, analytics, tips et premium documentés ; surfaces natives incomplètes | P1 | Parcours complet, comptabilité et retraits vérifiés |
| DuskVorn AI | Indisponible selon README | P2 | Architecture privée, politique de données, évaluations et coûts |
| Trust & Safety | Briques backend documentées | P0 | Délais, qualité des décisions, recours et transparence mesurés |
| Internationalisation | 49 langues avec contrôles structurels | P1 | Relecture native et QA visuelle/VoiceOver sur appareils |
| Distribution mobile | Applications natives en développement ; publication non attestée | P0 | Comptes fournisseurs, signatures, conformité et tests de release |
| Fiabilité | Quelques optimisations et CI documentées | P0 | SLO, alertes, restauration et mesures de production |

## 3. Écarts natifs à traiter

Les fichiers [Android PARITY](../android-native/PARITY.md) et [iOS PARITY](../ios-native/PARITY.md) restent les sources détaillées. Cette liste n'en remplace pas le contenu.

### Android — écarts explicitement documentés

| Écart | Impact | Travail attendu |
| --- | --- | --- |
| Pièces jointes vidéo/fichier/audio absentes des conversations de groupe | Expérience de messagerie incomplète | Aligner les capacités de composition et de lecture sur le contrat Web |
| Édition des listes non disponible | Gestion sociale limitée | Ajouter l'édition avec autorisations et tests |
| Endpoint « listes dont je suis membre » absent | Fonction incomplète à l'échelle du produit | Définir le contrat backend avant l'UI |
| Joueurs PLAY REACTION et SEQUENCE manquants | Deux types de défis non jouables nativement | Implémenter les joueurs et tests de règles |
| Environ 10 destinations deep-linkables sur environ 86 | Partage et navigation externes incomplets | Prioriser les destinations fréquentes et tester chaque schéma |
| Adaptation tablette limitée | Mauvaise utilisation de l'espace sur grands écrans | Étendre les layouts adaptatifs |
| Actualisation globale au retour au premier plan absente | Données potentiellement périmées | Définir et tester une stratégie de refresh du cycle de vie |
| Affichage d'articles en texte brut | Lecture éditoriale dégradée | Évaluer un rendu HTML/Markdown assaini et accessible |

### iOS — écarts et blocages explicitement documentés

| Écart | Nature | Travail attendu |
| --- | --- | --- |
| Google Sign-In natif non implémenté | Travail client | Implémenter le flux natif et tester la validation serveur |
| Sign in with Apple natif | Bloqué par prérequis Apple Developer/entitlements | Obtenir et configurer les prérequis officiels avant de promettre la fonction |
| Écriture de la catégorie professionnelle et de sa visibilité | Manquante | Ajouter le parcours de réglages et tests API |
| Solde/historique des revenus créateur | Manquant dans l'app | Ajouter les vues de lecture ; ne pas confondre consultation et achat |
| Retraits créateur | Manquant, prérequis de liaison/vérification du wallet | Implémenter le parcours complet et ses contrôles |
| Réglages tips/premium du profil créateur | Manquants | Ajouter les réglages autorisés côté serveur |
| Couverture XCTest en CI | Non exécutée par le workflow selon la matrice | Ajouter une cible et un job de tests lorsque faisable |
| QA VoiceOver et visuelle multi-langue | Vérification appareil requise | Exécuter une matrice réelle et conserver les résultats |

**Règle :** une ligne ne passe à « terminée » qu'après un test de bout en bout sur le vrai contrat backend, des tests automatisés pertinents et une preuve de validation sur plateforme lorsque le comportement dépend du matériel ou du système d'exploitation.

## 4. Différenciateurs à construire

### A. Découverte que l'utilisateur contrôle

- Explications compréhensibles des recommandations.
- Contrôles « voir plus », « voir moins », masquer et sujets suivis.
- Diversité des créateurs et limitation des répétitions.
- Mesure des retours négatifs et des sessions sans contenu pertinent.
- Respect systématique des comptes privés, blocages, mutes et restrictions premium.

**Mesures :** rétention après découverte, taux de masquage, diversité des auteurs, répétition, complétion vidéo et satisfaction déclarée. Ne pas optimiser uniquement le temps passé.

### B. Outils créateurs transparents

- Revenus, frais, seuils, délais et statuts clairement expliqués.
- Historique vérifiable des transactions et retraits.
- Analyses utiles et compréhensibles.
- Parcours cohérents Web et natif dans le respect des règles de paiement des stores.

**Mesures :** créateurs actifs, créateurs ayant reçu un paiement, taux de succès des retraits, litiges et délai de résolution.

### C. IA utile et respectueuse de la vie privée

- Traduction contextuelle et assistance multilingue.
- Recherche en langage naturel.
- Assistance à la création.
- Aide aux équipes de modération, avec décision finale humaine pour les cas sensibles.
- Contrôle d'accès, minimisation des données, rétention définie, opt-out et budget de fonctionnement.

Ne pas réactiver DuskVorn AI avant la revue de sécurité, les évaluations de qualité et la validation de l'infrastructure.

### D. Confiance mesurable

- Motifs de modération compréhensibles.
- Appels réellement suivis et délais publiés.
- Protection anti-usurpation et anti-spam.
- Journalisation des actions administratives.
- Rapport de transparence agrégé et respectueux de la vie privée.

## 5. Plan de livraison proposé

### Lot 1 — Baseline et preuves (P0)

- [ ] Établir les SLO et tableaux de bord des parcours critiques.
- [ ] Vérifier sauvegarde et restauration PostgreSQL en environnement isolé.
- [ ] Cartographier les API sensibles et les tests d'autorisation.
- [ ] Établir la matrice de validation Web/Android/iOS avec les écarts et blocages externes.
- [ ] Mesurer les performances sur appareils et réseaux représentatifs.

### Lot 2 — Parcours mobiles prioritaires (P1)

- [ ] Choisir les cinq écarts natifs qui affectent le plus l'adoption.
- [ ] Définir pour chacun le contrat, les tests et les critères d'acceptation.
- [ ] Livrer des PR petites et indépendantes.
- [ ] Vérifier chaque PR sur le SHA exact avant fusion.

### Lot 3 — Discover et créateurs (P1)

- [ ] Porter Discover sur Android et iOS.
- [ ] Ajouter les contrôles de recommandation.
- [ ] Compléter les surfaces créateurs prioritaires.
- [ ] Vérifier les parcours financiers de bout en bout.

### Lot 4 — IA et Live (P2)

- [ ] Réaliser l'étude d'architecture et de confidentialité de l'IA.
- [ ] Configurer et tester Egress/replay.
- [ ] Définir les limites, coûts et garde-fous d'exploitation.

### Lot 5 — Croissance saine (P2)

- [ ] Instrumenter activation et rétention J1/J7/J30.
- [ ] Améliorer les outils de parrainage après attribution et anti-fraude.
- [ ] QA linguistique et accessibilité sur appareils.
- [ ] Développer des communautés locales et partenariats.

## 6. Critères de qualité communs à toutes les PR

- Contrat API inchangé ou migration explicitement documentée.
- Authentification et autorisation validées côté serveur.
- Validation des entrées, rate limiting et erreurs cohérentes.
- Tests unitaires et d'intégration adaptés au risque.
- Vérification de pagination, états vides, chargement, erreur et reconnexion.
- Accessibilité et localisation, y compris RTL lorsque pertinent.
- Pas de secrets, données personnelles ou identifiants sensibles dans les logs.
- Aucun changement de production sans sauvegarde vérifiée et plan de retour arrière.
- Checks CI verts sur le commit exact.
- Documentation mise à jour avec limites et dépendances externes.

## 7. Ce que cet audit ne prétend pas démontrer

- Il ne mesure pas l'audience ni la part de marché de X ou de DuskVorn.
- Il ne prouve pas la disponibilité ou la sécurité de la production.
- Il ne confirme pas la qualité réelle des recommandations ou des traductions.
- Il ne certifie pas les apps dans les stores.
- Il ne prouve pas que les services externes non configurés fonctionnent.
- Il ne justifie aucune modification directe de la base de production.

**Conclusion :** la voie la plus crédible pour rendre DuskVorn compétitif consiste à fermer les écarts documentés, prouver la qualité réelle des parcours et investir ensuite dans des différenciateurs mesurables. La confiance, la fiabilité et la qualité d'expérience doivent guider les arbitrages, pas le simple nombre de fonctionnalités.

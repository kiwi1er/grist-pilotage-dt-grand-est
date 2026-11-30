# Préparation des droits et de la recette

## Matrice proposée, non appliquée

| Profil | Lecture activités | Mise à jour |
|---|---|---|
| Administration | Toutes | Toutes et configuration |
| Direction territoriale | Toutes | Toutes les activités |
| Direction d’atelier | Toutes par défaut, limitation atelier possible | Activités organisées par son atelier |
| Personnel | Activités de son atelier ou auxquelles il participe ailleurs | Activités où il est référent ou intervenant |

Le périmètre de lecture des personnels inclut ici leurs interventions hors atelier : proposition à valider. La création, la suppression et les colonnes sensibles nécessitent des règles distinctes. Suppression réservée à l’administration dans la première proposition. Les droits de structure et de modification des rôles restent réservés aux administrateurs.

## Mise en œuvre Grist

Les filtres du widget et les pages masquées ne définissent pas les autorisations. Appliquer les règles avancées sur les tables, lignes et colonnes. Le widget lit les seules données autorisées à l’utilisateur. L’accès complet demandé par le widget concerne les capacités de son code, sans remplacer les droits de l’utilisateur connecté.

Identifier les utilisateurs connectés par leur email de compte Grist et une table d’attributs protégée. La table COLLABORATEURS dispose d’Email, Rattachements, Directeur et DT ; vérifier les emails et les rôles avant utilisation. Distinguer le rôle de propriétaire technique de l’appartenance à la direction. Ne pas permettre aux utilisateurs de changer leur rôle ni leur atelier.

Vérifier rec ET newRec : un utilisateur ne doit pas déplacer une activité vers un autre atelier ou changer les personnes pour élargir ses droits. Protéger les colonnes d’attribution si nécessaire. Décider du cas des activités multi-ateliers et du rôle des ateliers associés. Les agrégats/formules, références et anciennes tables Noticia doivent être vérifiés pour éviter une exposition indirecte.

Le connecteur actuel ne permet pas de configurer les règles avancées ni de modifier le widget d’une page. Cette partie nécessite une intervention dans l’interface Grist. Aucun droit n’a été changé.

## Tests avant ouverture

Tester comme propriétaire, direction, directeur 08 et personnel 08 : lecture des lignes, consultation des références, modification autorisée et refusée, tentative de changement d’atelier/intervenants, création, suppression, exports et widget. Vérifier les contributions hors atelier et l’absence de fuite par indicateurs. Ne jamais considérer un filtre comme un test d’autorisation.

## Suite

1. Publier le widget v0.4 et recharger sa page dans Grist.
2. Ajouter les données fictives via les propositions du connecteur, puis vérifier les références.
3. Valider la matrice et appliquer/tester les droits avant partage aux équipes.
4. Reprendre le chantier des exports après la recette des accès ; le CSV actuel reste un prototype.

Documentation : https://support.getgrist.com/access-rules/ et https://support.getgrist.com/widget-custom/


## État de recette au 30 novembre 2026

Lecture et mise à jour testées avec Marine ROUX (67/68), puis Dorothée PAZGRAT (08 et interventions ailleurs). Modification des références d’attribution interdite aux personnels. Référentiels consultables mais non modifiables par eux. Création par formulaire publié et consultation de la réponse testées après sécurisation. Suppression d’une activité refusée à Dorothée. Anciennes tables Noticia, récapitulatifs d’activités et ACCES_UTILISATEURS supprimés.

Correction importante : le langage de prédicats Grist compile `or` en booléen ; ne pas utiliser `(liste or [])` comme remplacement de liste vide. Utiliser directement `in rec.Intervenants` et `in user.Profil.Ateliers_geres`.

## Gestion des accès v0.5 — préparée, publication en attente

La page utilise COLLABORATEURS, pagination/recherche et une fiche de modification avec récapitulatif puis confirmation. Seuls Role_acces, Acces_actif et Ateliers_geres sont modifiables. Les rôles pris en charge sont Administrateur, Directeur d’atelier, Personnel ; Direction territoriale reste non définie et n’est pas accordée par l’interface. Les noms, emails, présence et rattachement personnel restent gérés dans le référentiel Grist.

Précondition obligatoire avant publication : règle de colonne sur COLLABORATEURS.Role_acces. Propriétaires : lecture autorisée. Administrateurs actifs et présents : lecture autorisée. Tous les autres : lecture refusée. Laisser U neutre pour les non-propriétaires dans ce groupe : les règles existantes de COLLABORATEURS réservent déjà les modifications aux administrateurs. Les attributs utilisateur Grist continuent d’être évalués côté serveur.

Le widget détecte l’accès administratif grâce à la valeur non censurée du rôle Administrateur dans les données renvoyées par Grist. Sans cette protection de colonne, ce signal ne permet pas de distinguer les profils : ne pas publier avant son application et son test. Le masquage de la navigation ne constitue pas une autorisation d’écriture ; chaque mise à jour utilise applyUserActions et reste contrôlée par les ACL côté Grist.

Les propriétaires techniques ont déjà tous les droits et voient aussi la page. Les autres utilisateurs doivent être administrateurs actifs pour voir ce rôle. Tests d’interface réels encore à réaliser après la protection : page absente pour Marine/Dorothée, présente pour propriétaire, refus des écritures directes pour personnel, changement contrôlé d’un accès de test, persistance et actualisation. Aucun réglage d’accès réel n’a été effectué pour tester le code.

La sauvegarde relit le référentiel et bloque si l’état des accès a changé depuis l’ouverture. Il s’agit d’une détection préalable de conflit, sans transaction de comparaison atomique. Des changements simultanés restent à éviter. Le code limite l’activation aux personnes présentes avec email unique, rôle défini et ateliers existants. Conserve au moins un administrateur et au moins un administrateur actif lorsqu’il en existait un. Ces garde-fous d’interface ne remplacent pas les règles Grist.

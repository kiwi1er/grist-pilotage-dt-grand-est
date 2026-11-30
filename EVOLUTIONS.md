# Évolutions — Pilotage DT Grand Est

## v0.1
Interface de direction en consultation : cinq vues, filtres partagés, fiches activités, export CSV. Calculs documentés et vérifiés sur des cas limites.

## Retours de présentation
Classer chaque demande :
- Présentation : disposition, graphique, tri ou navigation.
- Indicateur : définition, période, numérateur, dénominateur et traitement des valeurs manquantes.
- Donnée nouvelle : champ, source, responsable et moment de saisie.

## Prochaines étapes
1. Tester l’intégration au document Grist au-delà de l’aperçu local.
2. Valider les indicateurs avec la direction sur les activités fictives.
3. Définir visibilité et modification pour direction, directeurs d’atelier et formateurs.
4. Configurer les droits Grist, dont les activités multi-ateliers et les référentiels.
5. Ajouter des fiches de modification avec validation des champs et respect des droits.
6. Définir les temps de préparation, coordination, intervention et transport, ainsi que la capacité disponible si un indicateur de charge réelle est demandé.
7. Prévoir une ventilation multi-dates et multi-agents si nécessaire.
8. Enrichir les partenariats en distinguant partenaires, commanditaires et financeurs.

## Points d’interprétation
Le nombre d’activités ne mesure pas une charge réelle. Une thématique peu représentée ne prouve pas un besoin non couvert. Les effectifs additionnés ne donnent pas un nombre de personnes uniques. Un filtre ne remplace pas un droit d’accès. Les tables d’import Noticia ne sont pas utilisées.


## v0.6 préparée — création et suivi dans le widget

Quatre parcours natifs reprennent les formulaires publiés ; aucune redirection n’est nécessaire. La fiche propose une édition selon le profil, avec une section de suivi. Validation des obligations, nombres, dates et références ; récapitulatif avant toute écriture ; détection des changements concurrents sur les champs envoyés ; aucune relance automatique d’une création après réponse réseau incertaine. Une protection signale la fermeture d’une saisie non enregistrée.

Le profil et les règles de création ont été configurés dans Grist. La recette réelle se poursuit sur la v0.6. Les réglages détaillés sont dans INSTALLATION.md. Le commit v0.5 reste le point de retour.


## v0.7 — note de réunion, point 2, premier ajustement

Années scolaires du 1er septembre au 31 août ajoutées au choix d’année, en complément des années civiles. Les années proposées sont déduites des activités accessibles. Le calendrier suit la sélection : janvier-décembre en année civile, septembre-août en année scolaire, avec l’année sur chaque mois. Les clics sur les cellules conservent le périmètre scolaire. Les données sans date restent disponibles dans Toutes les années.

Validation : 29 tests passent, dont les frontières août/septembre, la date de contact du démarchage, le croisement mois/période et le calendrier sur deux années. Vérification visuelle du calendrier, du clic mensuel, de la réinitialisation et du retour à l’année civile. Aucune modification de données, de formulaires ou de droits Grist pour cette évolution.

Suite du point 2 à traiter progressivement, un ajustement à la fois : temporalité mensuelle et regroupements ; recherche textuelle des personnes ; visibilité des filtres actifs ; tris des tableaux ; retour après consultation ; recette CSV ; aperçu des activités au survol ; lecture de la mobilisation sur les deux mois à venir ; contrôle des indicateurs, annulations, alertes et explications. Chaque point doit commencer par une vérification de l’existant. La partie 1 du compte rendu est différée à la demande de l’utilisateur.


## v0.7.1 — tris chronologiques des listes

Demande précisée par l’utilisateur : afficher les activités des plus récentes aux plus anciennes ou inversement, plutôt que déplacer le filtre de mois. Toutes les activités conserve les tris par intitulé et atelier et ajoute les deux sens de date ; les listes ouvertes depuis le calendrier bénéficient du même sélecteur. Le tri est conservé après consultation et dans le lien de la vue.

La vue d’ensemble affiche désormais une colonne Échéance de relance et un tri chronologique sur la date de relance renseignée, ou l’échéance COQ en son absence. Aucun remplacement par la date de l’activité : ce serait une information différente. Les critères d’inclusion des relances restent inchangés. Tri appliqué avant de retenir les cinq lignes de l’aperçu ; le lien Ouvrir la liste conserve son sens et expose les deux dates dans la liste complète. Les activités sans date restent en fin de liste dans les deux sens.

Dans Ateliers & programmation, le détail des coopérations propose le même choix, au sein de chaque groupe de coopération. Le calendrier et les tableaux de personnes restent inchangés. Partenaires et Thématiques ne sont pas modifiés.

Validation : 32 tests passent, avec dates manquantes, invalides, identiques, date de contact du démarchage et priorité de l’échéance de relance sur COQ. Simulation de sept relances : tri ascendant/descendant avant limite de cinq, liste complète, conservation à la fermeture et au rechargement, tri des coopérations et inspection visuelle. Le jeu de simulation reste local dans preview/ et ne doit pas être publié.


## v0.7.2 — recherche dans le filtre Personnes

Le filtre multisélection Personnes propose une recherche textuelle sur le libellé affiché. Recherche insensible aux accents et à la casse ; plusieurs termes peuvent être saisis dans un ordre différent. Seuls les noms correspondant à tous les termes restent affichés. Les cases cochées restent sélectionnées même lorsqu’une recherche les masque. Effacer la recherche ne retire aucune sélection ; Réinitialiser efface recherche et filtres. Aucun nom correspondant est signalé explicitement.

Vérification dans le navigateur avec des personnes synthétiques : recherche REFERENT 08, sélection d’une personne, recherche 67 et deuxième sélection, absence de résultat, effacement de la recherche et réinitialisation générale. Les sélections masquées sont conservées, les compteurs et le lien de vue reflètent les deux personnes. Aucune modification des données ou permissions Grist.


## v0.7.3 — filtres actifs visibles et retrait individuel

Une ligne de boutons sous les filtres récapitule les années civiles ou scolaires, ateliers, personnes, types, états, mois, période, mode équipe et ciblages éventuels (thématique, relances, recherche d’activité). Chaque sélection possède sa propre croix. Le retrait d’une valeur multisélection conserve les autres valeurs et les autres filtres ; le sens du tri est conservé. Retirer l’atelier du mode équipe désactive aussi ce mode devenu sans atelier de référence. Réinitialiser reste le contrôle global.

La zone est masquée sans sélection et sur la gestion des accès. Chaque bouton possède un nom accessible et le focus passe au bouton suivant après suppression, ou à Réinitialiser s’il ne reste rien.

Vérification locale dans le navigateur : combinaison année, deux ateliers, deux personnes, type et tri descendant ; suppression d’un atelier en conservant les personnes ; suppression d’une personne ; ajout/retrait de recherche d’activité ; mode équipe puis retrait de son atelier ; mois et période indépendants ; réinitialisation retrouvant les 84 activités du jeu synthétique. Inspection visuelle de la ligne de filtres. Aucune écriture de données ou de permissions Grist.


## v0.7.4 — tri du tableau Qui est mobilisé ?

Le tableau Ateliers & programmation / Qui est mobilisé ? propose Plus grand nombre d’activités et Plus petit nombre d’activités. Le classement s’applique avant pagination et conserve la recherche. À nombre égal, ordre alphabétique, puis identifiant pour stabiliser les homonymes. Changer le sens ramène à la première page. Le sens sélectionné demeure lors des changements de filtre dans la session du widget.

Le mode équipe conserve deux groupes séparés, triés dans le même sens : membres de l’équipe et autres personnes associées. Les personnes sans activité dans la sélection ne sont pas ajoutées ; le nombre d’activités ne mesure pas un temps de travail ni une disponibilité.

Validation navigateur sur données synthétiques : vingt personnes avec huit ou neuf activités, deux sens et pagination, retour en page un lors d’une inversion, conservation de la recherche 08, mode équipe et groupes séparés. Contrôle visuel du sélecteur et du tableau. Aucune modification des données, calculs de volumes ou droits Grist.

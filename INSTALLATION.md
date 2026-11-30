# Publication GitHub Pages et intégration dans Grist

## Publication
Publier uniquement le contenu de dist/ dans le dossier dist/ du dépôt dédié : index.html, styles.css, model.js, access.js, forms-config.js, activity-editor.js, activity-ui.js, app.js, assets/ et .nojekyll. Le fichier de redirection existant à la racine doit être conservé.

Ne pas publier preview/ ni un export Grist. Aucune clé API à fournir.

Dans les paramètres GitHub du dépôt, rubrique Pages, choisir la publication depuis la branche hébergeant ces fichiers et le dossier racine. Si le dépôt héberge déjà un widget, préserver son contenu et utiliser un sous-dossier dédié.

## Installation dans Grist
1. Ouvrir le document de test de programmation DT Grand Est.
2. Ajouter une nouvelle page, choisir Widget personnalisé et la table ACTIVITES.
3. Choisir URL personnalisée et coller l’URL HTTPS GitHub Pages du widget.
4. Accorder Accès complet au document. Ce niveau permet la lecture des tables de référence ; la v0.5 utilise aussi applyUserActions pour la gestion des accès, exclusivement sur COLLABORATEURS après confirmation.
5. Nommer la page Pilotage DT — Prototype et agrandir la section.

Le plugin utilisé pour modifier Grist ne permet pas d’ajouter cette page : l’installation se fait dans l’interface Grist.

## Tables utilisées
Obligatoires : ACTIVITES, ATELIERS, COLLABORATEURS, THEMATIQUES.
Complémentaires : SOUS_THEMATIQUES et PARTENAIRES. Si une table complémentaire est absente, la partie concernée est sans données.

Les identifiants techniques actuels des colonnes sont utilisés. Renommer une page est sans conséquence ; changer un identifiant technique nécessite d’adapter le code.

## Vérification dans Grist
- La barre indique Connecté à Grist et le bandeau Démonstration a disparu.
- Le nombre d’activités correspond au document.
- Filtrer sur un atelier et une période, puis ouvrir une fiche.
- Vérifier le partenaire de test et, sur une formation, les identifiants Noticia si renseignés.
- Actualiser après une modification dans Grist, notamment dans un référentiel.

Une lecture refusée produit une erreur explicite et ne déclenche jamais le remplacement par une démonstration.

## Limites
La v0.1 est destinée à la direction. Elle ne définit pas les restrictions par atelier. Ne pas la présenter comme un espace sécurisé par rôle avant configuration et vérification des droits Grist.

Les fiches sont en lecture seule. La création reste dans les formulaires existants.

## Mise à jour
Publier tous les fichiers de dist/ ensemble et conserver la version précédente. Utiliser une URL de test avant une évolution importante. Restaurer les fichiers précédents permet un retour à l’interface précédente ; la v0.1 ne change pas les données.


## Précondition v0.5 — Gestion des accès

Protéger COLLABORATEURS.Role_acces par une règle de colonne : OWNER lecture autorisée ; administrateur avec Personnel_actif et Acces_actif lecture autorisée ; tous les autres lecture refusée. La modification reste contrôlée par les règles de COLLABORATEURS. Cette protection est obligatoire avant publication : elle sert de signal de capacité au widget pour masquer la navigation aux autres profils. Tester avec un propriétaire, un directeur et un personnel après chaque changement de ces règles.

La page de gestion fonctionne uniquement dans Grist et reste absente des démonstrations publiques et de l’extrait local. Trois champs sont modifiables : Role_acces, Acces_actif, Ateliers_geres. Noms, emails, rattachements et Personnel_actif se gèrent dans COLLABORATEURS. Le rôle Direction territoriale reste en attente de définition.

Le partage du document, les droits OWNER et les formulaires publiés ne sont pas administrés par cette page. La sécurité des données repose sur les ACL Grist ; le masquage des menus n’est qu’une adaptation de l’interface.

## Préparation v0.6 — saisie et suivi des activités

Statut au 30 novembre 2026 : code et simulation validés. Profil_widget calculé, sa confidentialité vérifiée en vue Personnel ; règles de création Personnel et Directeur ajoutées et enregistrées par le propriétaire. Publication v0.6 pour poursuivre la recette réelle. Le début des deux conditions de création reste à confirmer en situation réelle ; leur emplacement et les droits C seuls ont été vérifiés sur capture.

### Formulaires repris

Les quatre formulaires publiés ont été relevés le 30 novembre : Action interne (14 champs), Démarchage (18), Prestation (26), Formation PDFC/PrAF (30). Le type est fixé par le choix initial. Les autres questions, leur ordre et leurs obligations sont conservés dans forms-config.js. Le commanditaire est obligatoire pour Démarchage et Prestation. Les deux colonnes Date_contact et Date_prevue restent distinctes. Depuis la v0.6.1, le widget affiche Date_contact sous « Date du premier contact » et Date_prevue sous « Date prévue du premier jour », sans modifier les colonnes ni les données Grist. Toute évolution future des formulaires devra être répercutée dans ce fichier.

La modification ajoute une section de suivi : durée réalisée, effectif, relance, groupes, intervenant extérieur, pièces et montants. Elle envoie uniquement les champs modifiés. Le type d’une fiche existante est conservé. Les champs d’affectation restent protégés pour le personnel. Une ancienne valeur facultative inchangée n’est pas effacée ni bloquée au seul motif qu’elle ne figure plus dans les choix actuels.

### Profil connecté

L’API des widgets utilisée ici ne fournit pas directement l’email courant. La proposition initiale ajoute dans COLLABORATEURS une colonne Text calculée Profil_widget, libellé « Profil widget », avec la formule vide `""`. Cette étape ne duplique encore aucune information de rôle. Configurer d’abord les règles de colonne ci-dessous, puis remplacer la formule vide par :

```python
import json
return json.dumps({
  "id": $id,
  "role": $Role_acces,
  "actif": bool($Acces_actif),
  "present": bool($Personnel_actif),
  "rattachement": $Rattachements.id,
  "ateliers": [atelier.id for atelier in $Ateliers_geres]
})
```

Cette colonne ne définit aucun nouveau rôle : elle reflète les réglages existants. Elle contient des informations de droits et doit avoir son propre groupe de règles de colonne dans COLLABORATEURS :

1. `user.Access in [OWNER]` : R vert, U neutre.
2. `user.Profil.Personnel_actif and user.Profil.Acces_actif and user.Profil.Role_acces == "Administrateur"` : R vert, U neutre.
3. `rec.Email == user.Email` : R vert, U neutre.
4. Tous les autres : R rouge, U neutre.

Conserver les règles table et Role_acces existantes. En vue d’un personnel, seule sa propre valeur Profil_widget doit être lisible ; les autres sont censurées. Ne pas se contenter de masquer visuellement cette colonne. Le widget refuse les profils absents, inactifs, ambigus ou non pris en charge ; l’administration conserve sa capacité fondée sur la lecture protégée de Role_acces. Les données de profil ne sont jamais stockées dans le navigateur ni publiées sur GitHub.

### Droit de création d’une activité

Conserver les règles de modification déjà testées. Dans le bloc ACTIVITES / Toutes, ajouter les deux règles suivantes après OWNER et Administrateur, avant « Tous les autres ». Pour ces deux règles, seul C est vert ; R, U et D restent neutres.

Personnel :

```python
user.Profil.Personnel_actif and user.Profil.Acces_actif and user.Profil.Role_acces == "Personnel" and newRec.Atelier_organisateur == user.Profil.Rattachements and (newRec.Referent_de_l_action == user.Profil.id or user.Profil.id in newRec.Intervenants) and newRec.Titre_de_l_action and newRec.Referent_de_l_action and newRec.Type_d_activite in ["Action interne", "Démarchage", "Prestation", "Formation PDFC/PrAF"] and newRec.Etat_de_l_action in ["À venir", "En cours", "Réalisé", "Reporté", "Annulé", "À relancer"] and (newRec.Type_d_activite not in ["Démarchage", "Prestation"] or newRec.Organisme)
```

Directeur d’atelier :

```python
user.Profil.Personnel_actif and user.Profil.Acces_actif and user.Profil.Role_acces == "Directeur d’atelier" and newRec.Atelier_organisateur in user.Profil.Ateliers_geres and newRec.Titre_de_l_action and newRec.Referent_de_l_action and newRec.Type_d_activite in ["Action interne", "Démarchage", "Prestation", "Formation PDFC/PrAF"] and newRec.Etat_de_l_action in ["À venir", "En cours", "Réalisé", "Reporté", "Annulé", "À relancer"] and (newRec.Type_d_activite not in ["Démarchage", "Prestation"] or newRec.Organisme)
```

`newRec` décrit la ligne proposée à la création, conformément à la documentation Grist : https://support.getgrist.com/access-rules/#access-rule-conditions . Ne pas utiliser `(liste or [])` dans une règle Grist. Ces droits permettront aussi la création directe dans la table par les éditeurs, dans le même périmètre ; l’interface du widget reste l’entrée proposée, mais ne peut pas être une barrière d’accès indépendante du document.

Les créations par lien de formulaire publié suivent leur propre parcours : leur fonctionnement ne prouve pas le droit C du widget connecté. Garder les liens existants pendant la recette. Aucun élargissement aux personnes sans accès au document n’est prévu.

### Recette et mise en ligne

La simulation locale est dans preview/editor-host.html, sans connexion à Grist et sans écriture externe. Ne jamais publier preview/. Contrôles locaux : 26 tests, quatre créations simulées, commanditaire obligatoire, saisie décimale française, date/heure Paris, suivi durée/effectif/état, champs protégés et consultation sans bouton de modification.

Après configuration Grist : vérifier une création de chaque type en vue Personnel, une création Directeur dans et hors de son périmètre, une édition autorisée et refusée, la conservation des affectations, les profils inactifs, et une personne Administrateur non OWNER. Vérifier séparément les soumissions publiées encore utilisées. Les tests locaux ne remplacent pas cette recette serveur.

Publier ensuite les fichiers dist/ et mettre l’URL du widget à `https://kiwi1er.github.io/grist-pilotage-dt-grand-est/dist/?v=0.6`. Le paramètre évite la réutilisation de l’ancienne page en cache.


## v0.8 — migration des périodes

Utiliser `https://kiwi1er.github.io/grist-pilotage-dt-grand-est/dist/?v=0.8`. La table PERIODES n’est plus lue par le widget et ne figure plus dans tableNames. Les mois/trimestres/semestres sont générés automatiquement pour l’année civile ou scolaire choisie.

Ordre de nettoyage Grist : sauvegarde privée déjà préparée ; validation de la suppression de la colonne calculée ACTIVITES.Periode ; contrôle de l’absence de références ; validation de la suppression de PERIODES. Ne plus approuver la demande antérieure d’ajout des colonnes Type_periode et Calendrier, devenue sans objet. Aucun nouveau référentiel de remplacement ne doit être créé.

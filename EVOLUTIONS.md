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

# Mon Petit Coin de Bretagne — Nouveau site

📁 Ce dossier se trouve sur le **Bureau** de l'ordinateur (`Desktop\mon-petit-coin-de-bretagne`).

Refonte complète du site de la maison d'hôtes **Mon Petit Coin de Bretagne** (Riantec, Morbihan), à partir d'un audit du site actuel (Wix) et des avis clients (Booking.com, Tripadvisor).

## Stack technique

**HTML / CSS / JavaScript pur — zéro dépendance, zéro build.**
Aucun framework, aucun `npm install` nécessaire : le site s'ouvre et se déploie tel quel. (Astro avait été envisagé initialement, mais l'outil d'exécution de commandes de cette session s'est révélé indisponible, rendant tout outil nécessitant un build impraticable — le HTML/CSS/JS pur s'est donc imposé, avec l'avantage d'être plus simple à maintenir sans connaissances techniques.)

## Structure

```
index.html                    Accueil
chambres/index.html           Vue d'ensemble des chambres
chambres/citadelle.html       Chambre premium — Citadelle
chambres/petite-mer.html      Chambre premium — Petite Mer
chambres/grande-plage.html    Chambre premium — Grande Plage
chambres/babord.html          Suite Bâbord
chambres/tribord.html         Suite Tribord
piscine.html                  Piscine intérieure chauffée
petit-dejeuner.html           Petit-déjeuner
jardin.html                   Le jardin
le-morbihan.html              Découverte du Morbihan
avis.html                     Avis clients (Booking + Tripadvisor)
tarifs.html                   Grille tarifaire 2026
informations-pratiques.html   CGV + règlement piscine (accordéon)
mentions-legales.html         Mentions légales
contact.html                  Contact & réservation (formulaire mailto + carte)
css/style.css                 Feuille de style unique (charte graphique)
js/main.js                    Menu mobile, apparitions au scroll
js/annonces.js                Pop-ups et bandeaux (gérés depuis /admin)
js/carousel.js                Carrousels de photos + agrandissement plein écran (galeries comprises)
js/theme.js, css/themes.css   Thèmes saisonniers (gérés depuis /admin)
content/theme.json            Programmation des thèmes
content/annonces.json         Annonces enregistrées par l'espace d'administration
admin/index.html              Espace d'administration du site
js/activities-data.js         Données du guide local (à éditer pour ajouter/modifier une activité)
js/decouvrir.js               Logique du guide : filtres, recherche, planificateur, carte, expériences
sitemap.xml, robots.txt       SEO
research/                     Notes d'audit du site actuel, synthèse des avis, sources du guide local
assets/source/                Copie locale des ~65 photos originales (archive)
```

## Design et animations

Palette de bleus (marine, océan, écume), typographies Fraunces (titres) et Inter (texte). Tout le style est dans `css/style.css`, les animations dans `js/main.js`, ajoutées au chargement sans toucher aux fichiers HTML :

- en-tête transparent sur la grande photo, vitré au défilement, masqué en descendant et réaffiché en remontant ;
- titres principaux qui montent mot à mot, vagues animées en bas des grandes photos ;
- photos qui s'ouvrent comme des volets, apparitions en cascade, chiffres clés qui défilent ;
- reflets d'eau sur les photos de la piscine, lumière du matin sur celles du petit-déjeuner ;
- parallaxe léger, bandeau défilant (accueil), rose des vents en filigrane dans le pied de page, menu mobile plein écran.

Les états « avant apparition » ne s'appliquent que si JavaScript tourne (classe `js` posée dans le `<head>`) : l'éditeur `/admin` et les navigateurs sans script affichent tout le contenu. Toutes les animations s'arrêtent si le visiteur a demandé à limiter les mouvements (`prefers-reduced-motion`).

## Mesure d'audience

Sans cookie et sans service tiers, sur l'hébergement Netlify :

- `js/main.js` envoie chaque page vue et quelques actions à `/api/hit` (`navigator.sendBeacon`) ; les visites depuis un appareil connecté à `/admin` ne sont pas comptées. La provenance de la visite est jointe aux demandes de séjour (champ caché `origine` du formulaire, visible dans l'email).
- `netlify/functions/collect.mjs` enregistre chaque entrée dans le magasin Netlify Blobs `audience` (une clé par entrée, jamais de compteur partagé). Le visiteur n'est reconnu qu'une journée : empreinte chiffrée IP + navigateur + sel aléatoire du jour, sel effacé la nuit suivante. Rien n'est enregistré depuis les aperçus de déploiement.
- `netlify/functions/submission-created.mjs` garde, pour chaque demande reçue, la chambre, les dates et la provenance (ni nom, ni email, ni message).
- `netlify/functions/audience-nuit.mjs` (chaque nuit à 2 h 17 UTC) résume les journées passées et efface le détail.
- `netlify/functions/stats.mjs` (`/api/stats?jours=7|30|90|365`) sert le tableau de bord ; accès réservé à une clé GitHub qui peut modifier ce dépôt (la même que celle de l'outil).
- Logique commune : `netlify/lib/audience.mjs`. Dépendance : `@netlify/blobs` (`package.json`).

## Gestion du site (`/admin/`)

Un espace d'administration permet de modifier le site sans toucher au code, depuis un ordinateur ou un téléphone : **https://www.monpetitcoindebretagne.com/admin/**

- **Annonces** : pop-ups d'événement (titre, texte, photo, bouton, dates d'affichage, fréquence) et bandeaux d'information en haut de page. Enregistrées dans `content/annonces.json`, affichées par `js/annonces.js` (inclus sur toutes les pages).
- **Tableau de bord** (onglet ouvert par défaut) : visiteurs, pages vues, demandes de séjour, appels et autres actions (email, Booking.com, boutons « Réserver », itinéraires), provenance des visiteurs, pages les plus vues, appareils, villes, efficacité des annonces (vues / clics) et dernières demandes, sur 7 jours, 30 jours, 3 mois ou 12 mois, comparés à la période précédente.
- **Thèmes** : thèmes saisonniers (Noël, Nouvel An, Hiver, Saint-Valentin, Printemps, Été, Automne, Halloween) à appliquer tout de suite ou à programmer par dates ; couleurs d'accent, teinte des grandes photos, décor (guirlande, lune, soleil) et effet animé facultatif (neige, confettis, cœurs, pétales, reflets, feuilles, chauves-souris). Enregistrés dans `content/theme.json`, appliqués par `js/theme.js` (dans le `<head>` de chaque page) avec `css/themes.css`. Si deux thèmes se chevauchent, le plus court l'emporte. Aperçu sans publier : ajouter `?theme=noel` à l'adresse d'une page (`?theme=fin` pour quitter).
- **Pages** : modification directe des textes (toucher un texte pour l'écrire), des liens et des photos de chaque page ; duplication / suppression / déplacement d'une ligne de tableau, d'un élément de liste ou d'un bloc.
- **Carrousels** : bouton « ＋ Carrousel » dans l'éditeur de pages (placé sous la partie sélectionnée). Toucher une photo d'un carrousel ou d'une galerie ouvre son gestionnaire : ajout de plusieurs photos d'un coup, ordre, description, légende, remplacement, suppression, transformation d'une galerie en carrousel. Rendu par `js/carousel.js` (flèches, points, clavier, glisser au doigt, agrandissement plein écran).
- **Remplacer** : rechercher un texte sur tout le site et le remplacer partout en une fois.
- **Historique** : chaque publication est conservée ; possibilité de revenir à n'importe quelle version précédente.

**Connexion** : une clé d'accès GitHub « fine-grained » limitée à ce dépôt, avec la permission *Contents : Read and write* (procédure détaillée sur l'écran de connexion). La clé n'est stockée que dans le navigateur de l'appareil utilisé.

**Fonctionnement** : chaque publication crée un enregistrement (commit) sur la branche `main` via l'API GitHub ; Netlify le détecte et met le site à jour automatiquement. Les photos envoyées sont redimensionnées dans le navigateur et rangées dans `assets/photos/` et `assets/annonces/`. Le fichier `admin/derniere-publication.json` sert à vérifier que la mise en ligne est terminée.

## Guide local « Découvrir la Bretagne autour de vous »

Intégré à `le-morbihan.html` : recherche instantanée, filtres par catégorie, planificateur « Que faire aujourd'hui ? », parcours/expériences avec timeline, carte schématique (sans clé d'API — voir `js/decouvrir.js`), et coups de cœur d'Emmanuelle. Un teaser « Et autour de vous ? » a été ajouté sur chaque fiche chambre, et un rappel sur la page contact.

**Pour ajouter/modifier une activité** : éditez le tableau `ACTIVITIES` dans `js/activities-data.js` (un objet = une activité, schéma commenté en tête de fichier). Le rendu se met à jour automatiquement, aucune autre modification nécessaire. Sources et méthodologie détaillées dans `research/decouvrir-sources.md`.

## Photos

Les pages référencent actuellement les photos via le CDN de l'ancien site (`static.wixstatic.com`) — ce sont vos vraies photos, servies avec redimensionnement et compression automatiques par ce CDN (rapide, optimisé). Une copie locale complète a été téléchargée dans `assets/source/` par catégorie, au cas où vous souhaiteriez couper toute dépendance à l'ancien hébergement Wix.

**Important : chaque photo a été vérifiée visuellement une par une** avant d'être associée à une page, pour éviter les erreurs (une piscine légendée « jardin », une salle à manger commune présentée comme une chambre, etc. — corrigées durant la construction). Faute de photos individuelles distinctes pour Citadelle/Petite Mer/Grande Plage sur les sources publiques actuelles, certaines photos de chambre premium sont réutilisées entre ces trois fiches (les trois chambres étant structurellement identiques : 30 m², douche italienne, dressing). À affiner dès que des photos propres à chaque chambre seront disponibles.

## Points laissés en TODO (transparence, rien n'a été inventé)

- **Noms des chambres premium** (Citadelle / Petite Mer / Grande Plage) : utilisés sur votre demande explicite ; absents des sources publiques actuelles (site Wix, Booking, Tripadvisor), qui regroupent les 3 chambres sans nom individuel. À faire valider auprès d'Emmanuelle et Christophe.
- **Mentions légales** : hébergeur du nouveau site à préciser selon votre choix d'hébergement définitif.
- Voir `research/audit-site-actuel.md` pour les deux contradictions relevées entre pages du site actuel (horaires piscine, heure de départ) et la source retenue pour trancher.

## Prévisualiser le site en local

Sans serveur Node/Python disponible sur cette machine, un petit script PowerShell autonome (`.claude/serve.ps1`) sert le site sur `http://localhost:5173`. Pour le lancer vous-même :

```bash
powershell -ExecutionPolicy Bypass -File .claude\serve.ps1
```

Puis ouvrez `http://localhost:5173` dans un navigateur. Sinon, ouvrir simplement `index.html` directement dans un navigateur fonctionne aussi pour l'essentiel (le formulaire de contact et les liens relatifs fonctionnent en local par fichier).

## Déployer

Le site est un dossier de fichiers statiques : il se dépose tel quel sur n'importe quel hébergement mutualisé, ou sur Netlify / Vercel / GitHub Pages (glisser-déposer le dossier, aucune configuration de build requise).

# VELAR — site (velar-studio.com)

Refonte de velar-studio.com, construite à partir des wireframes papier. Seul le logo vient de l'ancien site.

## Lancer

```bash
npm install
npm run dev
```

## Mise en ligne

- Hébergé sur Vercel, déployé depuis GitHub (`seg1-exe/velar`) : `main` = production (velar-studio.com) ; toute autre branche poussée a son URL de prévisualisation. Build Vite : `npm run build` → `dist/`.
- L'ancien site est gardé dans le tag git `v1-old-site`.
- `vercel.json` : redirige les anciennes adresses des pages légales (`/legal-notice.html`, `/privacy-policy.html`) vers `#/legal` et `#/privacy`.
- SEO repris de l'ancien site dans `index.html` : description, partage (Open Graph, image `medias/velar-og.jpg`), données structurées de l'organisation, icône ; `public/robots.txt`, `public/sitemap.xml`. Page 404 : `public/404.html` (logo qui rebondit, reprise de l'ancien site).

## Pages (routes en hash)

| Route | Page |
|---|---|
| `#/` | **Work** : slider infini à gauche (molette, ↑↓ ou clic), la vidéo active joue en autoplay ; titre, description et 2 stills à droite. Clic sur la vidéo active : lecture / pause ; barre de lecture (temps, seek) au survol. Il n'y a plus de page projet : un ancien lien `#/work/<slug>` ouvre la home sur ce projet. |
| `#/playground` | **Playground** : mur infini de médias épars, chacun dans son format d'origine, qu'on parcourt en glissant (souris, doigt), à la molette ou aux flèches. Voir la section Playground. |
| `#/about` | Textes du site actuel, visuel, Clients, Services, adresse. |
| `#/contact` | Email, adresse, Instagram. |
| `#/legal` | Mentions légales et politique de confidentialité sur une seule page (`src/legal.js`) ; `#/privacy` y mène directement à la partie confidentialité. |

## Intro

Une seule fois par visite (session du navigateur), et seulement quand on arrive directement sur la home. Le grand logo se forme par taches au centre comme les titres, puis tout l'écran d'intro (fond et logo compris) se défait en taches aux bords flous, le même effet que le rideau entre les pages et la formation des vidéos, et laisse apparaître la home (dont le titre, les textes, la navigation et la vidéo se forment à ce moment-là). Le logo ne se déplace pas. Environ 2,2 s (ouverture en taches : 0,65 s). Désactivée avec « réduire les animations ».

- Décision prise dans `index.html` (avant le premier rendu, pour ne jamais voir la page avant l'intro) ; mémorisée dans `sessionStorage` (`velar-intro`). Pour la revoir : nouvel onglet, ou `sessionStorage.removeItem('velar-intro')` dans la console puis recharger.
- Pour travailler dessus : `INTRO_EACH_LOAD = true` dans `index.html` la rejoue à chaque chargement de la home (à remettre à `false` avant de mettre en ligne).
- Réglages dans `src/main.js` : `INTRO_OPEN` (moment de l'ouverture), `INTRO_OPEN_DURATION` (durée de l'ouverture en taches), `INTRO_PREFORM` (la home commence à se former un peu avant l'ouverture, pour être déjà là sous les taches) ; flou des taches : `CURTAIN_SOFT`.

## Navigation et transitions

- **Home** : la molette (ou ↑ ↓) passe au projet suivant ou précédent ; un geste de molette = un projet, même avec l'inertie d'un trackpad. Le titre fond puis se reforme, la description s'écrit, la vidéo et les stills se forment par taches.
- **Barre de lecture** : apparaît au survol de la vidéo active, disparaît après 2,5 s sans mouvement, reste affichée quand la vidéo est en pause. La vidéo lue est le `teaser` du projet (pour Arcane, la version longue de 41 s, en 4:3, recadrée dans la carte).
- **Stills au survol** (souris) : survoler un still l'affiche en grand à la place de la vidéo du projet, le temps du survol ; la vidéo continue de jouer dessous et réapparaît quand la souris s'en va (`card__still`). **Sur tablette, au tap** (mise en page ordinateur, sans survol) : un tap sur un still l'affiche, un tap sur l'autre still le remplace, un second tap sur le même ou un tap sur la vidéo le retire (sans mettre la vidéo en pause) ; il est aussi retiré au changement de projet. Le still affiché est repéré par un fin contour. Pas de stills sur téléphone.
- **Entre les pages** (Work, About, Contact, Legal) : rideau à taches aux bords flous. Les titres de l'ancienne page fondent, des taches couleur de fond la recouvrent (0,26 s), puis s'ouvrent sur la nouvelle (0,42 s), dont les titres se forment et les textes s'écrivent à ce moment-là. Le header reste visible au-dessus. Même effet que les titres et les vidéos (`curtain` dans `src/main.js`, `CURTAIN_IN` / `CURTAIN_OUT` ; flou des bords : `CURTAIN_SOFT`, option `soft` de `morph`).
- Avec « réduire les animations », toutes les transitions sont un simple fondu.

## Défilement doux

[Lenis](https://github.com/darkroomengineering/lenis) (`lenis` dans `package.json`) sur les pages qui défilent : About, Contact, Legal. À la molette et au trackpad seulement ; au doigt, le défilement reste natif. Pas sur la home, qui gère elle-même la molette (un geste = un projet). Le lien vers la partie confidentialité de Legal y défile aussi en douceur. Réglages dans `smoothScroll` (`src/main.js`) : `lerp` (inertie), `wheelMultiplier` (vitesse). Désactivé avec « réduire les animations ».

## Morphing des vidéos

`src/morph.js` : l'effet porte sur l'image qui arrive, dans l'esprit des grands titres. Elle se forme par taches (un bruit lisse coupé par un seuil qui descend, comme les lettres), en commençant par ses zones claires ; au début elle ondule, granuleuse et un peu agrandie, puis se pose et devient nette pendant que les taches fusionnent. Rendu WebGL dans un seul contexte partagé (shader compilé une fois pour toutes), recopié dans un canvas posé sur la zone, seulement le temps de l'effet.

- **Home (desktop)** : la liste glisse ; la vidéo du nouveau projet se forme dans sa carte pendant qu'elle arrive au centre, puis les 2 stills se forment l'un après l'autre.
- Pas d'effet sur le diaporama mobile de la home.
- Taches aux bords flous, comme le rideau. Dans `src/main.js` : `MEDIA_MORPH` (durée, 0,65 s ; stills un peu plus courts) et `MEDIA_SOFT` (flou des bords) ; taille des taches, ondulation, grain dans le shader de `src/morph.js`. Désactivé avec « réduire les animations ».

## Playground

`Playground` dans `src/main.js`, médias dans `src/data.js` (`playground`).

- **Médias** : 29 (11 vidéos, 18 images), ceux des slides 5, 7, 10, 11, 12, 13, 14, 22, 23, 25, 26, 27, 28, 33 et 36 de presentation.velar-studio.com, pris dans le deck « VELAR — Agency V2 » (Claude, Slides : https://claude.ai/artifact/3kiiSSPYX4kbEG2gKrWeDd), où ils ont la même définition mais sont bien moins compressés (images 2 à 5 fois plus lourdes, vidéos à un débit 2,5 à 4 fois plus élevé que dans `velar/presentation`). Petites versions pour le mur : vidéos à 360 px sur le petit côté (640 × 360 en 16:9), sans son, 10 s max (la vidéo de la slide 33 est coupée), affiche refaite pour les deux qui commençaient sur une image noire ou floue ; images en 900 px max ; 3,4 Mo en tout. Grand format pour le plein écran (`-hd`) : à la définition de la source, rien n'est agrandi (images jusqu'à 2048 px, vidéos jusqu'à 1920 × 1080) ; 28 Mo en tout, chargé seulement au clic, un média à la fois. La vidéo des chaussures (slide 7, deux plans côte à côte séparés par une bande blanche) est coupée en deux vidéos 16:9 sans la bande. Fichiers dans `public/medias/playground/`, nommés `s<slide>-<id d'origine>`. Correspondance avec les fichiers du deck (ids d'assets) et réglages d'export : `scripts/pg_from_deck.py` (à lancer sur les fichiers du deck téléchargés : `python scripts/pg_from_deck.py <dossier du deck> public/medias/playground`).
- **Ajouter un média** : le déposer dans `public/medias/playground/` et l'ajouter à la liste `playground` de `src/data.js` : `pgV('nom', largeur, hauteur)` pour une vidéo (`nom.mp4` + affiche `nom.webp`), `pgI('nom', largeur, hauteur)` pour une image, avec la taille du fichier d'origine en pixels (elle donne le format et la taille à l'écran), plus sa version grand format `nom-hd.mp4` ou `nom-hd.webp`. Vidéos courtes et légères (quelques secondes, 360 px sur le petit côté, sans son) : plusieurs jouent en même temps.
- **Format d'origine** : chaque média est affiché entier, jamais recadré, à une taille qui suit celle de son fichier d'origine dans `velar/presentation` (une image de 2048 px est plus grande qu'une vidéo de 648 px), avec des écarts resserrés pour que les petits médias restent assez grands : `PG_SIZE_CURVE` (1 = tailles proportionnelles à l'origine ; 0,5 actuellement : un média 3 fois plus petit à l'origine ne l'est plus que 1,7 fois). Le plus large (2048 px) prend 30 % de la largeur de la fenêtre sur desktop (614 px au plus, `PG_SCALE_MAX`) et 62 % sur mobile (`PG_WIDEST`) ; les autres suivent.
- **Disposition** (`pgLayout`) : les médias sont répartis régulièrement sur un motif, plus grand que l'écran, qui se répète à l'infini dans les deux sens (un même média n'est jamais visible deux fois à la fois). Taille du motif : `PG_COVERAGE` (part de la surface couverte par les médias, 0,34 ; plus haut = plus serré). Départ : une grille de 6 × 5 places, médias mélangés en évitant côte à côte deux médias de la même slide ou deux vidéos (recuit simulé). Puis répartition : les médias trop proches se repoussent, puis chacun avance vers le centre de la zone qui lui est la plus proche (méthode de Lloyd), ce qui comble les grands vides ; enfin aucun écart ne reste sous `PG_MIN_GAP` (320 px d'origine). Mesuré à 1024 px de large : le plus grand vide fait un cercle de 123 à 147 px de rayon (avant, avec une case par média de la taille du plus grand : 203 à 275 px). Nouvelle disposition à chaque arrivée sur la page (ordre et positions au hasard). Calcul : ~30 ms. Un média au bord droit ou bas du motif déborde sur la copie suivante : le mur a donc une copie de plus à gauche et en haut.
- **Déplacement** : glisser avec élan, molette (Maj + molette = horizontal), flèches. Pas de Lenis ici.
- **Plein écran** : un clic (ou un tap) sur un média, sans glisser, l'agrandit depuis sa place jusqu'au plus grand possible dans la fenêtre, entier, sur le fond du site, au-dessus du header (`openZoom` dans `src/main.js`, `.pg-zoom` dans `src/style.css`). La version grand format se pose en fondu dès qu'elle est prête ; une vidéo reprend où en était la petite. **Flèches** (boutons sur les côtés, en bas sur mobile ; ← → au clavier ; ou glissé horizontal sur le plein écran) : média précédent ou suivant, dans l'ordre du motif ; l'ancien glisse et s'efface, le nouveau arrive de l'autre côté, et le mur se recentre en douceur derrière sur la place du nouveau, pour qu'il y retourne à la fermeture (`stepZoom`). Toutes les copies du média ouvert sont cachées sur le mur. Un clic n'importe où, « Close » ou Échap le referme : il retourne à sa place. Le mur est arrêté à l'ouverture et ne bouge pas tant que le média est ouvert (sauf ce recentrage) ; on peut le glisser dès le clic de fermeture : le média suit alors sa place image par image (au lieu de viser l'ancienne puis de sauter à la nouvelle). Durée : 0,65 s (`ZOOM_MS`, et les transitions de `.pg-zoom`). Au survol d'un média, le curseur devient un anneau.
- **Apparition** : chaque tuile apparaît quand elle entre à l'écran (même animation qu'à l'arrivée sur la page) et se cache quand elle en sort, pour réapparaître la fois suivante. À l'arrivée, cascade depuis le centre ; pendant un glissé, les tuiles qui entrent apparaissent avec un léger décalage au hasard. Quand le mur se recale d'une période (glissé long), les tuiles identiques qui prennent la place à l'écran s'affichent directement (`is-instant`), sinon tout l'écran réapparaîtrait d'un coup. Ce transfert est fait dans `place`, dans la même image que le recalage (l'observateur de visibilité répond une image trop tard : l'écran restait vide une image, un blink).
- **Fluidité** :
  - les tuiles hors écran sont à opacité 0, donc pas dessinées ; pas de `content-visibility`, qui faisait oublier les images hors écran puis les redécoder à leur retour (tuile vide un instant) ;
  - les 29 images sont décodées d'avance à l'ouverture de la page ;
  - une tuile affichée garde son propre calque (`will-change`), pour que son apparition ne la fasse pas redessiner deux fois ; seules les tuiles à l'écran en ont un ;
  - les tuiles affichées sont suivies au fil des entrées et sorties, sans parcourir la page à chaque image ;
  - une balise vidéo n'est créée qu'une fois le mur arrêté (pas pendant un glissé ni son élan), pour une tuile visible, et détruite à sa sortie (décodeur libéré) ; au plus 8 à la fois sur desktop et 4 sur mobile (`PG_MAX_VIDEOS`) ; les autres tuiles vidéo montrent leur affiche.
- Mobile : header en blanc sur dégradé (comme la home) ; « Drag to explore » et Legal en mode différence.

## Fond animé

`src/noise.js` (en deux passes pour la fluidité : la lumière, lisse, est calculée en 1/4 de résolution, `lightScale` ; seul le grain est en pleine résolution) : un grain fin et aléatoire (WebGL, comme un grain de film) révélé par une lumière douce qui erre et se déforme comme de la fumée. Le grain est fixe (pas de scintillement) : seule la lumière bouge. Il passe sous le header, sauf sous les lettres du logo. Blanc sur fond sombre, noir sur fond clair. Réglages en haut du fichier (`SETTINGS` : taille du grain, vitesse) ; l'intensité se règle avec `opacity` sur `.noise-bg` dans `src/style.css`. Avec « réduire les animations », l'image reste fixe.

## Mobile

- **Menu** plein écran (bouton « menu ») : grands liens en capitales, email, Instagram, thème, legal. Les grands liens ont le même effet que les titres de la home : ils se forment par taches à l'ouverture, l'un après l'autre, et fondent à la fermeture (`initMenu`).
- **Home** : diaporama vertical infini (on revient au premier projet après le dernier, dans les deux sens), un projet par écran (défilement aimanté), vidéo plein cadre. Au doigt, défilement natif ; à la molette, au trackpad ou aux flèches (écran étroit sur ordinateur), un geste = un projet. Titre et description restent fixes en bas, en blanc sur un dégradé sombre qui monte du bas (lisibles sur toute image) ; quand le projet change, le titre fond puis se reforme et la description s'écrit. Pas de stills sur la home mobile. Le header passe en blanc sur un léger dégradé (au lieu du mode différence, qui le colorait sur les vidéos). Toucher la vidéo : lecture / pause, la barre de lecture apparaît en haut.
- Mêmes animations que sur desktop (titres qui se forment, textes qui s'écrivent).
- About, Contact, Legal recomposés à la largeur du téléphone. Contact : l'email sur deux lignes (coupé après @), aussi large que l'écran. Menu : « Contact » occupe toute la largeur.

## Curseur

`src/cursor.js` (souris uniquement, pas sur écran tactile) : un point en mode différence collé à la souris (sans retard, pour qu'il reste précis et ne saccade pas pendant les animations). Anneau sur les liens et sur les vidéos de la home (comme un bouton).

## Thème

Icône soleil / lune dans la navigation ; le choix est mémorisé dans le navigateur. Au clic, le nouveau thème se répand depuis l'icône en une tache organique aux bords granuleux (View Transitions + masque SVG `::view-transition-new(root)` dans `src/style.css`, durée dans `initTheme`). Les vidéos en lecture et visibles continuent de jouer pendant la bascule (sorties de la capture avec `view-transition-name`) ; pas quand le menu mobile les recouvre, sinon elles passeraient devant lui. On peut cliquer plusieurs fois de suite : pendant une bascule, le navigateur envoie les clics sur `<html>` au lieu du bouton, donc `initTheme` retrouve le bouton d'après la position du clic ; clics en rafale : interrompre une bascule (`skipTransition`) et en relancer une, chacune capturant toute la page, faisait planter Chrome / Brave (`STATUS_BREAKPOINT`). Désormais une bascule n'est jamais interrompue : les clics faits pendant sont comptés et le thème final est appliqué directement à la fin (nombre pair de clics : rien ne change) ; pendant un court temps de repos après une bascule (`THEME_REST`, 0,35 s), un clic change le thème directement, sans nouvelle capture. L'animation du masque est supprimée à la fin de chaque bascule. Navigateurs sans View Transitions : bascule directe.

## Raccourcis

- Work : ↑ ↓ pour naviguer, Espace ou Entrée lecture / pause, ← → ±5 s.

## Contenu

Tout est dans `src/data.js` : projets (dans l'ordre d'affichage), clients, services et textes About repris du site actuel. Une description peut avoir plusieurs paragraphes, séparés par `\n\n` dans le texte. Le client d'un projet est gardé dans les données mais n'est pas affiché ; crédits, catégorie et année ont été retirés.

**Stills** : 2 par projet, dans `public/medias/stills/<slug>-1.webp` et `-2.webp` (pleine résolution de la source, jusqu'à 1920 px, webp qualité 88 : ils s'affichent aussi en grand dans la carte vidéo ; recadrés en 16:10 en miniature). Pris parmi les images existantes en paysage, complétés par des images extraites de la vidéo du projet (sous-titres de I Kept My Name coupés). Ba&sh : pas de vidéo portrait ; ses stills viennent des images de la campagne (ville, pièces, télés). Pour en changer, remplacer les fichiers en gardant les noms. `teaserMobile` / `posterMobile` : version portrait utilisée sur la home mobile (Bvlgari, Threshold).

## Stack

HTML / CSS / JS vanilla, Vite, Lenis (défilement doux).

## Typographie et effets texte

- **Titres** : la typo du logo VELAR, Archivo en largeur 112,5 et graisse 800 (mesurées sur le logo : épaisseur des fûts, largeur du E et du L ; Google Fonts, libre), en capitales. Réglages : `--display-wdth` et `--display-wght` dans `src/style.css`. Sur la home, le nom du projet tient sur deux lignes au plus : sa taille se réduit d'elle-même si besoin (`TITLE_MAX_LINES` dans `src/main.js`).
- **Petits textes** : Archivo. Libellés (navigation, catégories, rôles) en petites capitales espacées (largeur 75), texte courant en casse normale (largeur 88). Réglages : `--label-wdth` et `--text-wdth` dans `src/style.css`.
- Aucun décalage de lignes : les textes sont alignés à gauche et coulent normalement.
- **Classe `.fx`** (titres) : filtre SVG de seuil. Un flou gaussien suivi d'une coupe nette de l'alpha fait naître les lettres de taches quand le flou diminue, et les fait fondre quand il augmente. S'y ajoutent un léger flou, un bruit de déplacement et un halo. Sur Work, le titre fond puis se reforme à chaque changement de projet.
- **Attribut `data-type`** (petits textes) : effet machine à écrire avec curseur bloc, déclenché à l'entrée dans l'écran.
- **Attribut `data-fx`** : déclenche la formation d'un titre à son entrée dans l'écran. Les titres qui entrent à l'écran en même temps se forment l'un après l'autre (0,09 s d'écart). Sur About, chaque client et chaque service a le sien : ils apparaissent un par un.
- Avec « réduire les animations », les effets sont figés.

## Performance

- Fond animé : lumière en basse résolution, grain en pleine résolution, 24 images/s.
- Formations (vidéos, stills, rideau, intro) : un seul contexte WebGL partagé, résolution plafonnée.
- Barre de lecture : mise à jour seulement quand elle est visible, et seulement ce qui change.
- Curseur : déplacé directement au mouvement de la souris, sans boucle d'animation.

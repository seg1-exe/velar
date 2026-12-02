// Contenu du prototype. L'ordre du tableau est l'ordre d'affichage dans Work.
// teaser : vidéo jouée dans la liste Work (barre de lecture au survol)
// stills : 2 images affichées sous le texte (public/medias/stills, 800 px de large)

const stills = (slug) => [1, 2].map((n) => `medias/stills/${slug}-${n}.webp`);

export const projects = [
  {
    slug: 'bvlgari',
    title: 'Bvlgari',
    client: 'Bvlgari',
    description:
      "CGI film for Bvlgari's Allegra collection, where the Baciami and Baciami Ancora fragrances take shape between rose, vanilla, marble and light, in a warm, cinematic red.",
    teaser: 'medias/bvlgari.mp4',
    teaserMobile: 'medias/bvlgari_full.mp4', // version portrait pour la home mobile
    posterMobile: 'medias/BVLGARI_MOBILE_FIRST.webp',
    poster: 'medias/BVLGARI_FIRST.webp',
    stills: stills('bvlgari'),
  },
  {
    slug: 'monika',
    title: 'Monika',
    client: '',
    description:
      'Monika navigates a strange and oversized city, accompanied by a keyboard she seems unable to part with. As her journey unfolds, she is faced with a decision that may redefine her connection to the past.',
    teaser: 'medias/monika.mp4',
    poster: 'medias/MONIKA_FIRST.webp',
    stills: stills('monika'),
  },
  {
    slug: 'threshold',
    title: 'Threshold',
    client: '',
    description:
      'An editorial exploration of light, form and stillness as pauses in the everyday, those quiet doorways between where you are and where you could be.',
    teaser: 'medias/diapo_splitscreen.mp4',
    teaserMobile: 'medias/doublehalo.mp4', // version portrait pour la home mobile
    posterMobile: 'medias/SIGNATURE_AESTHETIC_MOBILE_FIRST.webp',
    poster: 'medias/SIGNATURE_AESTHETIC_FIRST.webp',
    stills: stills('threshold'),
  },
  {
    slug: 'magic-is-bash',
    title: 'Magic is Ba&sh',
    client: 'Ba&sh',
    description:
      "Creative direction of the Ba&sh Noël 2025 campaign, where the brand's signature red aesthetic spreads across Paris through gift machines, television screens and urban installations.",
    teaser: 'medias/TELES_desktop.mp4',
    poster: 'medias/BASH_FIRST.webp',
    stills: stills('magic-is-bash'),
  },
  {
    slug: 'jressens-plus-rien',
    title: "J'ressens plus rien",
    titleLines: ["J'ressens", 'plus rien'], // retour à la ligne imposé
    client: 'Rêves',
    description:
      "J'ressens plus rien is a music video conceived as a wild, high-speed visual ride through a world where we no longer feel anything, a journey that leaves us asking whether that numbness is a blessing or a curse.\n\nProduced by Rêves",
    teaser: 'medias/realo.mp4',
    poster: 'medias/REALO.webp',
    stills: stills('jressens-plus-rien'),
  },
  {
    slug: 'velar-short-film-festival',
    title: 'Velar Short Film Festival',
    client: '',
    description:
      'We believe the greatest part of creating is sharing. For our 2026 edition, more than ten artists came together to present their work through an immersive audiovisual and interactive exhibition, creating a space where cinema, digital art, and collective imagination meet beyond the screen.',
    teaser: 'medias/festival.mp4',
    poster: 'medias/FESTIVAL_FIRST.webp',
    stills: stills('velar-short-film-festival'),
  },
  {
    slug: 'arcane',
    title: 'Arcane',
    client: 'Arcane Étoile',
    description:
      "Creative direction and production of the Arcane Étoile jewelry campaign film, shot in Paris in July 2026, following Dara as he finds the key that unlocks the brand's hidden universe.",
    teaser: 'medias/arcane_full.mp4', // version longue (41 s, 4:3)
    poster: 'medias/ARCANE_FULL_FIRST.webp',
    stills: stills('arcane'),
  },
  {
    slug: 'i-kept-my-name',
    title: 'I Kept My Name',
    client: '',
    description:
      'A visual essay reflecting on transformation and permanence. As memories, matter, and experiences are replaced, what survives the passage of time?',
    teaser: 'medias/ikeptmyname.mp4',
    poster: 'medias/I_KEPT_MY_NAME_FIRST.webp',
    stills: stills('i-kept-my-name'),
  },
];

// À valider : certains projets sont en marque blanche, ne garder que les clients publiables.
export const clients = [
  'Louis Vuitton',
  'Fondation Louis Vuitton',
  'Bvlgari',
  'Augustinus Bader',
  'Ladurée',
  'Rothschild',
  'Musée Picasso',
  'Warner Music France',
  'Ba&sh',
  "L'Oréal",
];

// Textes repris tels quels du site actuel
export const about = {
  statement: 'We are a creative studio at the intersection of luxury, modernity, and craftsmanship.',
  text: [
    'Our approach is rooted in creation, experimentation, and the art of “crafting the unseen.”',
    'As a true accelerator of images, Velar designs visual emotional experiences that tell, resonate, and transform.',
  ],
  address: ['Paris based (FR)', '66 Avenue des Champs-Élysées,', '75008 Paris, France'],
  instagram: { label: '@velar.______', url: 'https://instagram.com/velar.___' },
};

export const services = ['Brand Storytelling', 'CGI & VFX', 'Filmmaking', 'Motion Design', 'Post Production'];

/* Playground : mur infini de médias épars, chacun dans son format d'origine.
   Médias des slides 5, 7, 10, 11, 12, 13, 14, 22, 23, 25, 26, 27, 28, 33 et 36 de
   presentation.velar-studio.com, pris dans le deck « VELAR — Agency V2 » (Claude, Slides),
   où ils sont bien moins compressés (même définition). Petites versions pour le mur : vidéos
   à 360 px sur le petit côté, sans son, 10 s max ; images en 900 px max.
   Fichiers dans public/medias/playground/, nommés s<numéro de slide>-<id d'origine>.
   w, h : taille du fichier d'origine, en pixels. Elle donne le format du média et sa taille à
   l'écran, proportionnelle à celle d'origine (voir pgLayout).
   Pour ajouter un média : pgV('nom', largeur, hauteur) (nom.mp4 + affiche nom.webp) ou
   pgI('nom', largeur, hauteur) (nom.webp), plus sa version grand format, montrée en plein
   écran au clic : nom-hd.mp4 ou nom-hd.webp, à la définition de la source.
   La vidéo des chaussures de la slide 7 (1848 × 512, deux plans séparés par une bande
   blanche) est coupée en deux vidéos 16:9, -l (gauche) et -r (droite), sans la bande. */
const pgV = (name, w, h) => ({
  type: 'video',
  src: `medias/playground/${name}.mp4`,
  poster: `medias/playground/${name}.webp`,
  hd: `medias/playground/${name}-hd.mp4`,
  w,
  h,
});
const pgI = (name, w, h) => ({
  type: 'image',
  src: `medias/playground/${name}.webp`,
  hd: `medias/playground/${name}-hd.webp`,
  w,
  h,
});

export const playground = [
  pgV('s05-7974284f', 810, 1080),
  pgI('s11-7068b9d9', 1200, 1600),
  pgI('s14-81bb586a', 1672, 942),
  pgV('s22-11d3d0dd', 1276, 720),
  pgI('s25-01410faf', 1300, 1734),
  pgI('s13-b6861427', 1600, 900),
  pgV('s26-7942f967', 896, 672),
  pgI('s28-74addb13', 1100, 1468),
  pgI('s12-cf6bc709', 2048, 1152),
  pgV('s22-2e3c8e5c', 1276, 720),
  pgI('s13-00ee8156', 1200, 1600),
  pgI('s23-eca65364', 2048, 1152),
  pgV('s07-b5c3f9ca-l', 907, 512),
  pgI('s11-a72bd9d1', 1200, 1600),
  pgI('s27-554923f6', 2048, 1152),
  pgI('s28-3f1132f7', 1100, 1468),
  pgV('s26-b61c96b5', 648, 486),
  pgI('s10-2cd4c8b4', 2048, 1152),
  pgI('s13-6b498b8c', 1200, 1600),
  pgV('s22-4050a4c2', 1276, 720),
  pgI('s25-ddc040ff', 1300, 1734),
  pgI('s36-36d1e48d', 2048, 1152),
  pgV('s07-b5c3f9ca-r', 907, 512),
  pgV('s33-aa3893ee', 1920, 1080),
  pgI('s11-35d697cf', 1200, 1600),
  pgI('s28-232b2ac2', 1100, 1468),
  pgV('s26-b58b5e75', 648, 486),
  pgI('s13-a04785ca', 1600, 900),
  pgV('s22-0dcc8f95', 1276, 720),
];

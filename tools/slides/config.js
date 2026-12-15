// Configuration des slides d'affichage dynamique du makers' lab.
// Tout ce qui est « éditorial » (couleurs, catégories, vues, événements récurrents) est ici.

const path = require('path');

const FONTS = path.join(__dirname, 'fonts');

module.exports = {
  // Format des écrans
  width: 1920,
  height: 1080,

  // Site public : cible des QR codes des vues multiples
  siteUrl: 'https://makerslab.em-lyon.com/events/',

  // Charte emlyon v01 10/26
  colors: {
    red: '#E2001A',
    grey: '#646363',
    black: '#1D1D1B',
    white: '#FFFFFF',
    // Aplats pastel : [plein, moyen, clair]
    pink: ['#F9CFE3', '#FCE7F1', '#FDF3F8'],
    blue: ['#BFE5FB', '#DFF2FD', '#EFF8FE'],
    lilac: ['#C3BCDE', '#E1DEEF', '#F0EEF7'],
    peach: ['#FAE0C5', '#FCEFE2', '#FEF7F1'],
    pistachio: ['#C9E4D6', '#E4F2EA', '#F1F8F5'],
    // Couleurs de texte « sur fond blanc »
    text: { pink: '#F0BDCB', blue: '#83D0F5', lilac: '#BFABD3', peach: '#F6D1AD', pistachio: '#97CEB4' },
    // Fond historique du makers' lab : #000063 à 10 % sur blanc
    labBackground: '#E6E6EF'
  },

  // Polices : la première trouvée est utilisée.
  // GT Super Display (charte) n'est utilisée que si quelqu'un la dépose dans fonts/gt-super/.
  fonts: {
    display: [
      path.join(FONTS, 'gt-super/GT-Super-Display-Regular.otf'),
      path.join(FONTS, 'playfair-display/PlayfairDisplay.ttf')
    ],
    displayItalic: [path.join(FONTS, 'playfair-display/PlayfairDisplay-Italic.ttf')],
    sans: [path.join(FONTS, 'inter/Inter-Regular.ttf')],
    sansItalic: [path.join(FONTS, 'inter/Inter-Italic.ttf')],
    sansSemiBold: [path.join(FONTS, 'inter/Inter-SemiBold.ttf')],
    sansBold: [path.join(FONTS, 'inter/Inter-Bold.ttf')]
  },
  // Noms déclarés dans les SVG en mode « texte éditable »
  fontFamilies: {
    display: "'GT Super Display', 'Playfair Display', serif",
    sans: "'Inter', 'Helvetica Neue', Arial, sans-serif"
  },

  // Logo de signature (année des 10 ans : 2026-2027)
  signatureLogo: 'makerslab-10-ans.svg',

  // Événements Eventbrite ignorés (formations machines textiles, très nombreuses)
  exclude: [/sewing|embroidery|plotter|couture|brodeuse|presse à chaud/i],

  // Catégories : ordre = priorité. `kind` est l'étiquette affichée, `color` l'aplat pastel.
  categories: [
    { id: 'design-sprint', match: /design sprint/i, label: { fr: 'Design Sprint', en: 'Design Sprint' }, color: 'peach' },
    { id: 'bootcamp', match: /bootcamp/i, label: { fr: 'Bootcamp', en: 'Bootcamp' }, color: 'lilac' },
    { id: 'textile', match: /sewing|embroidery|plotter|couture|brodeuse/i, label: { fr: 'Formation', en: 'Training' }, color: 'pink' },
    { id: 'ai', match: /\bai\b|\bia\b|prompt|chatgpt/i, label: { fr: 'Atelier IA', en: 'AI workshop' }, color: 'lilac' },
    { id: 'data', match: /data|power bi|tableau|excel/i, label: { fr: 'Atelier data', en: 'Data workshop' }, color: 'blue' },
    { id: 'fab', match: /3d|laser|blender|arduino|electronic/i, label: { fr: 'Atelier fabrication', en: 'Making workshop' }, color: 'pistachio' },
    { id: 'design', match: /design|figma|photoshop|indesign|canva|premiere|video/i, label: { fr: 'Atelier design', en: 'Design workshop' }, color: 'pink' },
    { id: 'workshop', match: /.*/, label: { fr: 'Atelier', en: 'Workshop' }, color: 'blue' }
  ],

  // Événements récurrents hors Eventbrite
  recurring: [
    {
      id: 'brown-bag',
      template: 'brownbag',
      color: 'peach', // couleur libre : aucune séquence ne l'utilise (labBackground pour le fond historique)
      rule: { weekday: 2, nth: 1 }, // 1er mardi du mois
      start: '12:10',
      end: '13:15',
      campus: 'lyon',
      lang: 'en',
      title: 'Brown Bag Meeting',
      topic: ['Innovation', 'AI', 'EdTech'],
      headline: 'Grab some lunch, and join us to talk about innovation! Open to all.',
      body:
        'In this very open format we simply gather at **lunch time** to share insights about trending topics around pedagogy. Whether you are a **student**, **staff** or **faculty**, feel free to come and share, learn about those matters.',
      recurrenceLabel: 'Every first Tuesday of the month',
      category: 'brown-bag',
      // Annonce permanente (slide à part, <campus>/brown-bag) : montre toujours la prochaine séance,
      // et passe à la suivante dès que la précédente est terminée.
      permanent: true,
      // Apparaît aussi dans les vues multiples (aujourd'hui, semaine…) quand une séance tombe dedans
      inLists: true,
      url: 'https://makerslab.em-lyon.com/events/'
    }
  ],

  campuses: {
    lyon: { label: { fr: 'Lyon', en: 'Lyon' }, place: { fr: "makers’ lab Lyon", en: "makers’ lab Lyon" } },
    paris: { label: { fr: 'Paris', en: 'Paris' }, place: { fr: "makers’ lab Paris", en: "makers’ lab Paris" } }
  },

  // Vues multiples. `range` : today | week | next-week | upcoming ; `filter` optionnel.
  // Séquences pour l'écran : un sommaire puis une slide par événement, à des URLs fixes
  //   <campus>/<id>/summary.png, <campus>/<id>/1.png … <slots>.png
  // Chaque séquence a sa couleur et son badge, repris sur toutes ses slides : on sait d'un coup d'œil
  // si c'est pour aujourd'hui ou pour plus tard. Les emplacements sans événement : voir emptySlot.
  //   summary : 'day' (cartes, heure en grand) | 'week' (colonnes par jour) | 'list'
  //   emphasis : ce qui est mis en avant sur les slides d'événement
  //   events : quels événements ont leur propre slide ('range' = toute la période, 'after-today' = à partir de demain)
  sequences: [
    {
      id: 'today',
      range: 'today',
      lang: 'fr',
      color: 'pink',
      summary: 'day',
      emphasis: 'time',
      events: 'range',
      slots: 8,
      badge: { fr: 'Aujourd’hui', en: 'Today' },
      title: { fr: 'Aujourd’hui au makers’ lab', en: 'Today at the makers’ lab' },
      empty: { fr: 'Pas d’atelier aujourd’hui', en: 'No workshop today' }
    },
    {
      id: 'week',
      range: 'week',
      lang: 'fr',
      color: 'blue',
      summary: 'week',
      emphasis: 'day',
      events: 'after-today',
      slots: 8,
      badge: { fr: 'Cette semaine', en: 'This week' },
      title: { fr: 'Cette semaine au makers’ lab', en: 'This week at the makers’ lab' },
      empty: { fr: 'Plus d’atelier cette semaine', en: 'No more workshops this week' }
    },
    {
      id: 'next-week',
      range: 'next-week',
      lang: 'fr',
      color: 'pistachio',
      summary: 'list',
      emphasis: 'date',
      events: 'range',
      slots: 8,
      badge: { fr: 'Semaine prochaine', en: 'Next week' },
      title: { fr: 'La semaine prochaine au makers’ lab', en: 'Next week at the makers’ lab' },
      empty: { fr: 'Pas encore d’atelier la semaine prochaine', en: 'No workshop next week yet' }
    }
  ],

  // Vues thématiques supplémentaires (sommaire seul) : <campus>/<id>.png
  views: [
    {
      id: 'ai-workshops',
      range: 'upcoming',
      lang: 'en',
      color: 'lab', // fond neutre du makers' lab : le lilas est réservé aux ateliers permanents
      filter: (e) => e.category === 'ai',
      maxDays: 28,
      title: { fr: 'Les prochains ateliers IA', en: 'Upcoming AI workshops' }
    }
  ],

  // Offres permanentes (gabarit « lab ») : <campus>/<id>.png, toujours publiées.
  // Bilingues : français en premier, anglais en dessous. QR code régénéré en vectoriel depuis `url`.
  announcements: [
    {
      id: 'textile-lab',
      template: 'lab',
      color: 'lilac', // couleur des ateliers permanents
      campus: 'lyon',
      kicker: { fr: 'Formations hebdomadaires', en: 'Weekly courses' },
      title: 'Textile lab',
      image: 'textile-lab.jpg',
      items: [
        { fr: 'Brodeuse numérique', en: 'Embroidery machine' },
        { fr: 'Plotter de découpe & presse à chaud', en: 'Cutting plotter & hot press' },
        { fr: 'Machine à coudre', en: 'Sewing machine' }
      ],
      note: { en: 'English speakers welcome!' },
      cta: { fr: 'Inscription', en: 'Register' },
      url: 'https://www.eventbrite.com/cc/textile-lab-lyon-3994143'
    },
    {
      id: 'fab-lab',
      template: 'lab',
      color: 'lilac', // couleur des ateliers permanents
      campus: 'lyon',
      kicker: { fr: 'Formations hebdomadaires', en: 'Weekly courses' },
      title: 'Fabrication',
      image: 'fab-lab.jpg',
      items: [
        { fr: 'Conception 2D & 3D', en: '2D & 3D design' },
        { fr: 'Découpe laser', en: 'Laser cutting' },
        { fr: 'Impression 3D', en: '3D printing' }
      ],
      note: { en: 'English speakers welcome!' },
      cta: { fr: 'Inscription', en: 'Register' },
      url: 'https://www.eventbrite.com/cc/digital-fabrication-lyon-4882591'
    }
  ],

  // Sommaire sans événement à venir (aujourd'hui, cette semaine à partir d'aujourd'hui, semaine prochaine) :
  // 'skip' = pas de fichier (les annonces permanentes occupent l'écran), 'next' = « Pas d'atelier » + prochain rendez-vous.
  emptySummary: 'skip',


  // Emplacement sans événement : 'skip' = aucun fichier (NovoDS ne trouve rien et passe à la suite),
  // 'summary' = copie du sommaire de la séquence (si NovoDS affichait une erreur sur une 404).
  emptySlot: 'skip',

  // Nombre maximal de cartes par slide avant pagination
  maxPerSlide: 8
};

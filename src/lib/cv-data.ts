export type Locale = "fr" | "en";

export interface Experience {
  id: string;
  title: string;
  company: string;
  location?: string;
  period: string;
  description: string;
  missions: string[];
  tags?: string[];
  note?: string;
}

export interface Education {
  id: string;
  diploma: string;
  school: string;
  year: string;
  description?: string;
}

export interface SkillCategory {
  name: string;
  skills: string[];
}

export interface SideProject {
  id: string;
  name: string;
  url?: string;
  status: string;
  kind: string;
  description: string;
  features: string[];
  tags: string[];
  showcase: { caption: string; desktopAlt: string; mobileAlt: string };
}

export interface PersonalInfo {
  firstName: string;
  lastName: string;
  title: string;
}

export const shared = {
  firstName: "Bryan",
  lastName: "DUPRESSOIR",
  // E-mail, phone and address live encoded in ./contact so bots cannot harvest them.
  portfolio: "https://bryandupressoir.vercel.app",
  github: "https://github.com/braiion",
  linkedIn: "https://www.linkedin.com/in/bryan-dupressoir",
  bonneOccaz: "https://bonneoccaz.fr",
  revGuessr: "https://www.revguessr.com",
  normandieStructures: "https://www.normandie-structures.fr",
};

export const cvContent = {
  fr: {
    nav: { projects: "Projets", experience: "Parcours", skills: "Compétences", contact: "Me contacter" },
    showroom: {
      otherLanguage: "English",
      sceneLabel: "Bryan en personnage 3D à côté d’une voiture, dans un showroom. Flèches gauche et droite pour déplacer la caméra en mode cinéma ou faire tourner la voiture sur les projets.",
      welcomeAlt: "Bryan Dupressoir en personnage 3D, adossé à l’aile d’une voiture jaune",
      portraitAlt: "Portrait de Bryan Dupressoir",
      turnHint: "Faites glisser la voiture pour la tourner.",
      pitch: "9 ans d’expérience en informatique : chef de projet en alternance chez Renault, 7 ans responsable informatique, et depuis 2024 des produits web que je conçois et livre moi-même, avec React, Next.js et l’IA.",
      loading: {
        progress: "Préparation de la 3D", scrolling: "La 3D se charge encore", ready: "C’est prêt, faites défiler", loaded: "La 3D est prête",
      },
      shortcuts: { label: "Accès rapide", top: "Revenir en haut", resume: "Lire le CV sur la page", short: "CV" },
      details: "Voir le détail",
      showEmail: "Afficher l’e-mail",
      bonneOccazAlt: { desktop: "Page d’accueil de BonneOccaz sur ordinateur", mobile: "Page d’accueil de BonneOccaz sur mobile" },
      /** Short versions for the full-screen stages; the complete lists live in project and otherProjects. */
      stages: {
        bonneoccaz: {
          description: "Plateforme automobile de recherche, publication et comparaison d’annonces. Menée de l’idée à la production : besoins, parcours, backlog, développement et livraison.",
          features: [
            "Conseiller IA : définir le besoin et trouver un véhicule",
            "Assistant à sources contrôlées : RAG/CAG, citations validées, réponses de repli",
            "Annonces, favoris, messagerie et modération",
            "Indicateur de prix, estimation des coûts et malus",
            "Espaces particuliers et professionnels",
          ],
        },
        revguessr: {
          description: "Jeu web où l’on reconnaît une voiture à son bruit moteur, avec environ 850 sons. Mené de l’idée à la production, en français, anglais et espagnol.",
          features: [
            "Défis solo : contre-la-montre, mort subite, défi du jour, voiture du jour",
            "Multijoueur en temps réel, jusqu’à 12 joueurs en Élimination",
            "XP, niveaux, badges, records et classement hebdomadaire",
            "Dépôt de sons par les joueurs, modération et administration",
            "Premium par abonnement avec Stripe, parrainage, guides d’écoute",
          ],
        },
        "paddock-studio": {
          description: "Application en jeu pour Assetto Corsa (Custom Shaders Patch), écrite en Lua et Python.",
          features: [
            "Ambiances heure, date et météo appliquées en un clic",
            "Ingénieur de piste : gomme, pressions, antipatinage et ABS selon la météo",
            "Mesure des performances image par image",
            "Interface et guides en français, anglais et espagnol",
          ],
        },
        "normandie-structures-site": {
          description: "Site web d’une entreprise d’architecture textile et de charpente métallique, développé avec Next.js, TypeScript et Three.js.",
          features: [
            "Accueil en 3D : la couverture d’un terrain de tennis s’assemble au défilement",
            "Une page par solution : préaux d’école, équipements sportifs, façades textiles",
            "Une quarantaine de projets à filtrer par type de structure",
            "Français, anglais et espagnol, thèmes clair et sombre",
          ],
        },
      },
      credit: { before: "Voiture 3D : ", model: "« [FREE] BMW M3 E30 »", author: " de Martin Trafas (TinoD2), ", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/deed.fr", changes: ", modifiée : sigles retirés, textures allégées, peinture animée." },
    },
    personal: {
      ...shared,
      title: "Chef de projet IT et développeur full-stack",
    },
    hero: {
      availability: "Disponible dès à présent — télétravail ou Normandie",
      kicker: "Je cadre le besoin, je pilote la livraison et je construis l’application.",
      secondaryCta: "Télécharger le CV",
    },
    projectsSection: {
      eyebrow: "Produit phare",
      title: "BonneOccaz, du besoin à la production",
      description: "Un produit construit avec l’IA dès son démarrage : spécifier le besoin, guider les agents, vérifier les fonctionnalités et faire évoluer l’application.",
      visit: "Voir le produit en ligne",
      showcase: "Captures réelles de bonneoccaz.fr, en version ordinateur et mobile.",
      role: "Conçu et développé en autonomie avec l’IA",
      otherTitle: "Autres projets",
      otherDescription: "Deux autres produits automobiles, construits avec la même méthode, et le site d’une entreprise.",
      otherVisit: "Voir le site",
      technicalDetails: "Sources, fonctionnement et évaluation",
      corpus: "97 entrées de FAQ publique et 11 sections du guide professionnel pour l’assistant Pro authentifié. Recherche plein texte et similarité textuelle dans PostgreSQL/Supabase, avec un secours local. Jusqu’à quatre sources sont transmises au modèle de langage (LLM).",
      safeguards: "Seuil minimal de pertinence, validation des identifiants cités et réponses de repli ou orientation vers le support. Les tests couvrent les citations inventées, les tentatives d’injection et la séparation public/Pro. Le mode CAG est configurable et conserve les restrictions de citation du RAG.",
      evaluation: "Pilote de 32 questions pour la recherche locale : contrôle de la présence du document attendu parmi les trois premiers résultats, avec un seuil de 90 %. Cette évaluation ne mesure pas encore systématiquement l’exactitude et la fidélité des réponses générées.",
      examples: [
        { title: "Comparer avant de choisir", body: "Un conseiller IA aide à préciser le besoin et à trouver un véhicule sur la plateforme. Recherche et comparaison d’annonces, indicateur de prix et estimations des coûts complètent ce parcours." },
        { title: "Répondre avec des sources contrôlées", body: "Pour l’aide sur la plateforme, recherche documentaire dans Supabase/PostgreSQL, validation des citations et séparation des contenus publics et Pro. Des réponses de repli prennent le relais lorsque les sources sont insuffisantes." },
      ],
      aiScope: "Aide à l’utilisation de BonneOccaz, à partir d’un corpus interne versionné dans Git. Aucun accès au Web ni aux données personnelles des comptes.",
    },
    project: {
      name: "BonneOccaz.fr",
      status: "Produit en bêta",
      tagline: "Achetez mieux, sans mauvaise surprise",
      description: "Plateforme automobile de recherche, publication et comparaison d’annonces, enrichie par des outils d’aide à la décision, des parcours professionnels, un conseiller automobile IA et un assistant d’aide à l’utilisation.",
      features: [
        "Conseiller IA : définir le besoin et trouver un véhicule sur la plateforme",
        "Assistance RAG/CAG : corpus interne, citations validées, tests d’injection et séparation public/Pro",
        "Annonces, favoris, messagerie et modération",
        "Indicateur de prix, estimation des coûts et malus",
        "Espaces particuliers et professionnels",
      ],
      tags: ["Next.js", "React", "TypeScript", "Tailwind", "Supabase", "PostgreSQL", "RAG/CAG", "Auth", "RLS", "Realtime", "Resend", "Vercel"],
    },
    otherProjects: [
      {
        id: "revguessr",
        name: "RevGuessr.com",
        url: shared.revGuessr,
        status: "En ligne",
        kind: "Jeu web",
        description: "Jeu web où l’on reconnaît une voiture à son bruit moteur, avec environ 850 sons. Défis solo, multijoueur en temps réel, classement, progression, Premium, contributions des joueurs et guides d’écoute, en trois langues.",
        features: [
          "Défis solo : contre-la-montre, mort subite, défi du jour, voiture du jour, trouve la voiture, plus récente ?",
          "Multijoueur en temps réel : Classique, Élimination jusqu’à 12 joueurs, partie rapide et invitation par lien",
          "Environ 850 sons moteur d’environ 70 marques, avec crédits et licences de chaque enregistrement",
          "Progression : XP, niveaux, badges, records et classement hebdomadaire",
          "Dépôt de sons par les joueurs, modération et espace d’administration",
          "Premium par abonnement avec Stripe, parrainage, guides d’écoute et pages marques",
          "Interface en français, anglais et espagnol, pensée pour le mobile",
          "Qualité : tests automatisés et contrats de base de données avant chaque livraison",
        ],
        showcase: {
          caption: "Captures réelles de revguessr.com, en version ordinateur et mobile.",
          desktopAlt: "Page d’accueil de RevGuessr sur ordinateur, avec le défi express",
          mobileAlt: "Page d’accueil de RevGuessr sur mobile",
        },
        tags: ["Next.js", "React", "TypeScript", "Supabase", "PostgreSQL", "NextAuth", "Stripe", "Zustand", "TanStack Query", "Jest", "Vercel"],
      },
      {
        id: "paddock-studio",
        name: "Paddock Studio",
        status: "Sortie en préparation",
        kind: "Application pour simulateur",
        description: "Application en jeu pour le simulateur Assetto Corsa (Custom Shaders Patch) : ambiances heure, date et météo appliquées en un clic, filtre visuel réaliste, caméras et ingénieur de piste qui adapte pneus, pressions et aides à la météo.",
        features: [
          "Bibliothèque d’ambiances avec transitions douces et scènes personnelles",
          "Ingénieur de piste : gomme, pressions, antipatinage et ABS selon la météo",
          "Mesure des performances image par image pour éviter les à-coups",
          "Interface et guides en français, anglais et espagnol, paquet de distribution automatisé",
        ],
        showcase: {
          caption: "Montage de captures réelles en jeu : panneaux Conduite et Monde, puis notifications de l’application en roulant.",
          desktopAlt: "Panneaux Paddock Studio de conduite et de scènes ouverts en jeu à côté d’une BMW M3 dans la brume",
          mobileAlt: "Notifications Paddock Studio en roulant : scène appliquée, état de la piste et configuration adaptée",
        },
        tags: ["Lua", "Custom Shaders Patch", "Python", "Assetto Corsa", "Agents IA"],
      },
      {
        id: "normandie-structures-site",
        name: "Normandie Structures",
        url: shared.normandieStructures,
        status: "En ligne",
        kind: "Site d’entreprise",
        description: "Site web de Normandie Structures, entreprise d’architecture textile et de charpente métallique. L’accueil en 3D montre l’assemblage d’une couverture de terrain de tennis, puis le site présente les solutions, les projets et le savoir-faire de l’entreprise, en trois langues.",
        features: [
          "Accueil en 3D : étude, calculs, fabrication et montage d’une couverture de terrain de tennis au fil du défilement",
          "Une page par solution, de l’architecture textile aux structures métalliques sur mesure",
          "Une quarantaine de projets à filtrer par type de structure, chacun avec sa page",
          "Pages dédiées au tennis, au padel et aux piscines, avec questions fréquentes",
          "Formulaire de demande d’étude et préférences de cookies",
          "Site en français, anglais et espagnol, thèmes clair et sombre, version mobile",
          "Pages statiques, plan du site et versions de langue déclarées pour les moteurs de recherche",
        ],
        showcase: {
          caption: "Captures réelles de normandie-structures.fr : l’accueil sur ordinateur, la structure assemblée sur mobile.",
          desktopAlt: "Page d’accueil du site Normandie Structures sur ordinateur, avec un terrain de tennis en 3D dans un village",
          mobileAlt: "Site Normandie Structures sur mobile, avec la couverture du terrain de tennis assemblée",
        },
        tags: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Three.js"],
      },
    ] satisfies SideProject[],
    methodSection: {
      eyebrow: "Méthode",
      title: "Une méthode de livraison rigoureuse, assistée par l’IA",
      description: "L’IA générative accélère la production ; la qualité vient du cadre posé autour.",
      steps: [
        { title: "Cadrer", body: "Besoin métier, parcours et backlog." },
        { title: "Spécifier", body: "Spécifications écrites, découpage en petits incréments." },
        { title: "Construire", body: "Développement assisté par agents IA, relecture du code généré." },
        { title: "Livrer", body: "Tests, vérification de chaque livraison, CI/CD." },
      ],
    },
    experienceSection: {
      eyebrow: "Expérience",
      title: "Un parcours entre produit, métier et technique",
      description: "Trois environnements, une constante : comprendre le besoin, décider et livrer une solution durable.",
    },
    experiences: [
      {
        id: "product-builder",
        title: "Développeur Full-Stack JS/TS",
        company: "Indépendant · BonneOccaz.fr, RevGuessr.com et Paddock Studio",
        period: "2024 — Aujourd’hui",
        note: "Projets commencés en parallèle de mon poste chez Normandie Structures en 2024–2025.",
        description: "Conception et mise en production de 2 applications web automobiles, BonneOccaz et RevGuessr, avec React, Next.js, TypeScript et Supabase/PostgreSQL, en utilisant des agents IA pour spécifier, relire, refactorer et tester les livraisons.",
        missions: [
          "Mené BonneOccaz et RevGuessr de l’idée au MVP puis en production, en cadrant besoins, parcours et backlog",
          "Conçu la recherche documentaire RAG/CAG de l’assistant BonneOccaz : 97 FAQ et 11 sections Pro, seuil de pertinence, citations validées et tests d’injection, évaluée sur 32 questions (top 3, seuil de 90 %)",
          "Mis en place des workflows agentiques : instructions, spécifications, implémentation, revue et tests à chaque livraison",
          "Développé le multijoueur temps réel de RevGuessr, jusqu’à 12 joueurs par partie (Supabase Realtime, RLS)",
          "Fiabilisé la production par des audits menés avec l’IA : régressions, droits d’accès et performance",
          "Automatisé la livraison (Git/GitHub, CI/CD, Vercel, Resend) et maintenu les applications en production",
        ],
        tags: ["Full Stack Builder", "Agents de code", "IA générative", "MVP", "React", "Next.js", "TypeScript"],
      },
      {
        id: "normandie-structures",
        title: "Responsable informatique",
        company: "Normandie Structures",
        location: "Normandie",
        period: "2018 — 2025",
        description: "Pilotage autonome du SI, gestion des besoins métier et déploiement de solutions techniques, avec support, incidents, formation des utilisateurs et coordination des prestataires.",
        missions: [
          "Piloté seul le SI pendant 7 ans : parc, logiciels, réseau et solutions métier",
          "Recueilli les besoins des équipes, puis sélectionné et déployé les solutions adaptées",
          "Assuré le support, la gestion des incidents et la formation des utilisateurs",
          "Piloté les projets et les prestataires jusqu’à la mise en service : planning, budget, recette et reporting à la direction",
        ],
        tags: ["Pilotage SI", "Gestion de projet", "Audit", "Support", "Formation"],
      },
      {
        id: "renault-cleon",
        title: "Chef de projet en alternance",
        company: "Renault Cléon",
        location: "Cléon (76)",
        period: "2016 — 2018",
        description: "Développement de deux applications métier en environnement industriel : gestion du parking des véhicules neufs en ASP.NET MVC (C#) et gestion des stocks et de l’outillage par QR codes en PHP.",
        missions: [
          "Conçu et exploité les bases MySQL et SQL Server associées",
          "Mené le cycle complet en Agile : besoins, spécifications, développement et tests",
        ],
        tags: ["ASP.NET MVC", "C#", "PHP", "QR codes", "SQL", "Agile"],
      },
    ] satisfies Experience[],
    education: [
      { id: "cesi", diploma: "Responsable en ingénierie des logiciels — titre RNCP niveau 6 (Bac+4)", school: "CESI Rouen", year: "2016 — 2018", description: "2 ans après BTS, en alternance." },
      { id: "bts-sio", diploma: "BTS SIO — option SLAM", school: "La Châtaigneraie, Mesnil-Esnard", year: "2016", description: "Solutions logicielles et applications métiers." },
    ] satisfies Education[],
    languages: [
      { name: "Français", level: "langue maternelle" },
      { name: "Anglais", level: "B2, lecture et rédaction techniques courantes" },
    ],
    skillsSection: {
      eyebrow: "Boîte à outils",
      title: "Des compétences pour livrer, pas pour cocher des cases",
      description: "Une stack récente complétée par une solide compréhension du produit, du MVP à l’exploitation.",
      education: "Formation",
      languages: "Langues",
    },
    skills: [
      { name: "Pilotage & collaboration", skills: ["Gestion de projet", "Pilotage SI", "Recueil des besoins", "Analyse fonctionnelle", "Coordination de prestataires", "Agile / Scrum", "Formation", "Support utilisateurs"] },
      { name: "Frontend", skills: ["React", "Next.js", "TypeScript", "JavaScript", "Tailwind CSS", "HTML5 / CSS3", "Responsive Design", "UX", "Product discovery", "Cadrage MVP", "Prototypage rapide"] },
      { name: "Back-end & data", skills: ["Node.js", "Supabase", "PostgreSQL", "API REST", "SQL", "Auth", "Storage", "RLS", "Realtime", "Stripe", "Modélisation des données"] },
      { name: "IA & qualité", skills: ["IA générative", "LLM", "RAG / CAG", "Agents de code IA", "Tests & revue de code", "Instructions de projet", "Évaluation de la recherche", "Jest", "Git / GitHub", "CI/CD", "Docker", "Vercel", "Lua"] },
    ] satisfies SkillCategory[],
    footer: {
      eyebrow: "Disponible pour échanger",
      title: "Construisons un produit utile",
      text: "Je cherche un poste de chef de projet IT ou de développeur full-stack, en télétravail ou en Normandie.",
      /** Left out on an upright phone, where the scene needs the room. */
      more: "Je suis le plus utile là où il faut les deux : comprendre le besoin, piloter la livraison et construire moi-même, avec l’IA comme outil de travail. Je suis aussi ouvert aux postes de responsable applicatif et de Product Engineer.",
      email: "M’écrire",
      github: "Voir GitHub",
    },
  },
  en: {
    nav: { projects: "Work", experience: "Experience", skills: "Skills", contact: "Contact me" },
    showroom: {
      otherLanguage: "Français",
      sceneLabel: "Bryan as a 3D character next to a car, in a showroom. Use the left and right arrow keys to move the camera in cinema mode or turn the car in the project sections.",
      welcomeAlt: "Bryan Dupressoir as a 3D character, leaning on the front wing of a yellow car",
      portraitAlt: "Portrait of Bryan Dupressoir",
      turnHint: "Drag the car to turn it.",
      pitch: "9 years in IT: apprentice project manager at Renault, 7 years as IT manager, and since 2024 web products I design and ship myself, with React, Next.js and AI.",
      loading: {
        progress: "Preparing the 3D scene", scrolling: "3D is still loading", ready: "Ready, scroll down", loaded: "3D is ready",
      },
      shortcuts: { label: "Quick links", top: "Back to top", resume: "Read the résumé on this page", short: "CV" },
      details: "See the details",
      showEmail: "Show e-mail",
      bonneOccazAlt: { desktop: "BonneOccaz home page on desktop", mobile: "BonneOccaz home page on mobile" },
      /** Short versions for the full-screen stages; the complete lists live in project and otherProjects. */
      stages: {
        bonneoccaz: {
          description: "An automotive marketplace for searching, publishing and comparing listings. Taken from idea to production: requirements, user journeys, backlog, development and delivery.",
          features: [
            "AI advisor: identify needs and find a vehicle",
            "Assistant with controlled sources: RAG/CAG, validated citations, fallback answers",
            "Listings, favourites, messaging and moderation",
            "Price indicator, ownership cost and tax estimation",
            "Consumer and professional account experiences",
          ],
        },
        revguessr: {
          description: "A web game where you recognise a car by its engine sound, with around 850 sounds. Taken from idea to production, in French, English and Spanish.",
          features: [
            "Solo challenges: time attack, sudden death, daily challenge, car of the day",
            "Real-time multiplayer, up to 12 players in Elimination",
            "XP, levels, badges, records and weekly leaderboard",
            "Player-submitted sounds, moderation and administration",
            "Premium subscription with Stripe, referrals, listening guides",
          ],
        },
        "paddock-studio": {
          description: "An in-game app for Assetto Corsa (Custom Shaders Patch), written in Lua and Python.",
          features: [
            "One-click time, date and weather atmospheres",
            "Race engineer: compound, pressures, traction control and ABS based on weather",
            "Frame-by-frame performance measurement",
            "Interface and guides in French, English and Spanish",
          ],
        },
        "normandie-structures-site": {
          description: "Website for a tensile architecture and steel structure company, built with Next.js, TypeScript and Three.js.",
          features: [
            "3D home page: a tennis court cover comes together as the page scrolls",
            "One page per solution: school canopies, sports facilities, fabric façades",
            "Around 40 projects to filter by type of structure",
            "French, English and Spanish, light and dark themes",
          ],
        },
      },
      credit: { before: "3D car: ", model: "“[FREE] BMW M3 E30”", author: " by Martin Trafas (TinoD2), ", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/deed.en", changes: ", modified: badges removed, lighter textures, animated paint." },
    },
    personal: {
      ...shared,
      title: "IT Project Manager and Full-Stack Developer",
    },
    hero: {
      availability: "Available now — remote or Normandy, France",
      kicker: "I scope the need, run the delivery and build web applications.",
      secondaryCta: "Download résumé",
    },
    projectsSection: {
      eyebrow: "Featured product",
      title: "BonneOccaz, from need to production",
      description: "A product built with AI from the outset: specify the need, guide agents, verify features and keep improving the application.",
      visit: "View live product",
      showcase: "Real screenshots of bonneoccaz.fr, on desktop and mobile.",
      role: "Designed and built independently with AI",
      otherTitle: "Other projects",
      otherDescription: "Two more automotive products, built with the same method, and a company website.",
      otherVisit: "Visit the site",
      technicalDetails: "Sources, implementation and evaluation",
      corpus: "97 public FAQ entries and 11 professional guide sections for the authenticated Pro assistant. PostgreSQL/Supabase full-text search and text similarity, with a local fallback. Up to four sources are passed to the language model (LLM).",
      safeguards: "A minimum relevance threshold, validation of cited source IDs, and fallback answers or support referrals. Tests cover fabricated citations, injection attempts and public/Pro separation. Configurable CAG mode retains the RAG citation restrictions.",
      evaluation: "A 32-question pilot for local retrieval checks whether the expected document appears in the top three results, with a 90% threshold. This evaluation does not yet systematically measure the accuracy and faithfulness of generated answers.",
      examples: [
        { title: "Compare before choosing", body: "An AI advisor helps clarify the need and find a vehicle on the platform. Listing search and comparison, a price indicator and cost estimates complete the journey." },
        { title: "Answer from controlled sources", body: "For platform help, document retrieval in Supabase/PostgreSQL, citation validation and separation of public and Pro content. Fallback answers take over when sources are insufficient." },
      ],
      aiScope: "Help with using BonneOccaz, based on an internal corpus versioned in Git. No access to the Web or personal account data.",
    },
    project: {
      name: "BonneOccaz.fr",
      status: "Beta product",
      tagline: "Buy smarter, without nasty surprises",
      description: "An automotive marketplace for searching, publishing and comparing listings, enhanced with decision tools, professional workflows, an AI automotive advisor and a platform help assistant.",
      features: [
        "AI advisor: identify needs and find a vehicle on the platform",
        "RAG/CAG assistance: internal corpus, validated citations, injection tests and public/Pro separation",
        "Listings, favourites, messaging and moderation",
        "Price indicator, ownership cost and tax estimation",
        "Consumer and professional account experiences",
      ],
      tags: ["Next.js", "React", "TypeScript", "Tailwind", "Supabase", "PostgreSQL", "RAG/CAG", "Auth", "RLS", "Realtime", "Resend", "Vercel"],
    },
    otherProjects: [
      {
        id: "revguessr",
        name: "RevGuessr.com",
        url: shared.revGuessr,
        status: "Live",
        kind: "Web game",
        description: "A web game where players identify a car from its engine sound, with around 850 sounds. Solo challenges, real-time multiplayer, leaderboard, progression, Premium, player contributions and listening guides, in three languages.",
        features: [
          "Solo challenges: time attack, sudden death, daily challenge, car of the day, find the car, which is newer?",
          "Real-time multiplayer: Classic, Elimination for up to 12 players, quick match and link invites",
          "Around 850 engine sounds from around 70 brands, with credits and licences for every recording",
          "Progression: XP, levels, badges, records and weekly leaderboard",
          "Player-submitted sounds, moderation and an admin area",
          "Premium subscription with Stripe, referrals, listening guides and brand pages",
          "Interface in French, English and Spanish, designed for mobile",
          "Quality: automated tests and database contract tests before every release",
        ],
        showcase: {
          caption: "Real screenshots of revguessr.com, on desktop and mobile.",
          desktopAlt: "RevGuessr home page on desktop, with the express challenge",
          mobileAlt: "RevGuessr home page on mobile",
        },
        tags: ["Next.js", "React", "TypeScript", "Supabase", "PostgreSQL", "NextAuth", "Stripe", "Zustand", "TanStack Query", "Jest", "Vercel"],
      },
      {
        id: "paddock-studio",
        name: "Paddock Studio",
        status: "Release in preparation",
        kind: "Racing simulator app",
        description: "An in-game app for the Assetto Corsa racing simulator (Custom Shaders Patch): one-click time, date and weather atmospheres, a realistic visual filter, cameras, and a race engineer that adapts tyres, pressures and driver aids to the weather.",
        features: [
          "Atmosphere library with smooth transitions and personal scenes",
          "Race engineer: compound, pressures, traction control and ABS based on weather",
          "Frame-by-frame performance measurement to avoid stutter",
          "Interface and guides in French, English and Spanish, automated release packaging",
        ],
        showcase: {
          caption: "Montage of real in-game screenshots: the Driving and World panels, then the app’s alerts on the road.",
          desktopAlt: "Paddock Studio driving and scene panels open in game next to a BMW M3 in the mist",
          mobileAlt: "Paddock Studio alerts while driving: scene applied, track condition and adapted configuration",
        },
        tags: ["Lua", "Custom Shaders Patch", "Python", "Assetto Corsa", "AI agents"],
      },
      {
        id: "normandie-structures-site",
        name: "Normandie Structures",
        url: shared.normandieStructures,
        status: "Live",
        kind: "Company website",
        description: "The website of Normandie Structures, a tensile architecture and steel structure company. The 3D home page shows a tennis court cover being assembled, then the site presents the company’s solutions, projects and expertise, in three languages.",
        features: [
          "3D home page: design, calculations, fabrication and assembly of a tennis court cover as the page scrolls",
          "One page per solution, from tensile architecture to bespoke steel structures",
          "Around 40 projects to filter by type of structure, each with its own page",
          "Dedicated pages for tennis, padel and swimming pools, with frequently asked questions",
          "Project enquiry form and cookie preferences",
          "French, English and Spanish versions, light and dark themes, mobile layout",
          "Static pages, sitemap and language versions declared for search engines",
        ],
        showcase: {
          caption: "Real screenshots of normandie-structures.fr: the home page on desktop, the finished structure on mobile.",
          desktopAlt: "Normandie Structures home page on desktop, with a 3D tennis court in a village",
          mobileAlt: "Normandie Structures website on mobile, with the finished tennis court cover",
        },
        tags: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Three.js"],
      },
    ] satisfies SideProject[],
    methodSection: {
      eyebrow: "Method",
      title: "A rigorous delivery method, assisted by AI",
      description: "Generative AI speeds up production; quality comes from the framework around it.",
      steps: [
        { title: "Scope", body: "Business need, user journeys and backlog." },
        { title: "Specify", body: "Written specifications, split into small increments." },
        { title: "Build", body: "Development assisted by AI agents, generated code reviewed." },
        { title: "Ship", body: "Testing, verification of every release, CI/CD." },
      ],
    },
    experienceSection: {
      eyebrow: "Experience",
      title: "Product, business and technology",
      description: "Three environments, one constant: understand the need, make decisions and deliver a durable solution.",
    },
    experiences: [
      {
        id: "product-builder",
        title: "Full-Stack JS/TS Developer",
        company: "Independent · BonneOccaz.fr, RevGuessr.com and Paddock Studio",
        period: "2024 — Present",
        note: "Projects started alongside my role at Normandie Structures in 2024–2025.",
        description: "Designed and shipped 2 automotive web applications, BonneOccaz and RevGuessr, with React, Next.js, TypeScript and Supabase/PostgreSQL, using AI agents to specify, review, refactor and test every release.",
        missions: [
          "Took BonneOccaz and RevGuessr from idea to MVP and into production, scoping needs, user journeys and backlog",
          "Designed the RAG/CAG retrieval behind the BonneOccaz assistant: 97 FAQ entries and 11 Pro sections, relevance threshold, validated citations and injection tests, evaluated on 32 questions (top 3, 90% threshold)",
          "Set up agentic workflows: project instructions, specifications, implementation, review and testing for every release",
          "Built RevGuessr’s real-time multiplayer, up to 12 players per game (Supabase Realtime, RLS)",
          "Hardened production through AI-assisted audits: regressions, access control and performance",
          "Automated delivery (Git/GitHub, CI/CD, Vercel, Resend) and maintained the applications in production",
        ],
        tags: ["Full Stack Builder", "Coding agents", "Generative AI", "MVP", "React", "Next.js", "TypeScript"],
      },
      {
        id: "normandie-structures",
        title: "IT Manager",
        company: "Normandie Structures",
        location: "Normandy, France",
        period: "2018 — 2025",
        description: "Autonomous ownership of IT systems, business requirements and technical solution rollouts, including support, incident management, user training and vendor coordination.",
        missions: [
          "Owned IT systems single-handedly for 7 years: hardware, software, network and business apps",
          "Gathered team requirements, then selected and deployed suitable solutions",
          "Provided user support, incident management and training",
          "Led projects and vendors through to go-live: schedule, budget, acceptance testing and reporting to management",
        ],
        tags: ["IT strategy", "Project Management", "Audit", "Support", "Training"],
      },
      {
        id: "renault-cleon",
        title: "Apprentice Project Manager",
        company: "Renault Cléon",
        location: "Cléon, France",
        period: "2016 — 2018",
        description: "Developed two business applications in an industrial environment: an ASP.NET MVC (C#) application for new-vehicle parking and a PHP application for stock and tool management with QR codes.",
        missions: [
          "Designed and operated the related MySQL and SQL Server databases",
          "Ran the full Agile cycle: requirements, specifications, development and testing",
        ],
        tags: ["ASP.NET MVC", "C#", "PHP", "QR codes", "SQL", "Agile"],
      },
    ] satisfies Experience[],
    education: [
      { id: "cesi", diploma: "Software Engineering Manager — French national qualification, RNCP / EQF level 6 (4 years of higher education)", school: "CESI Rouen", year: "2016 — 2018", description: "2 years after the BTS, work-study programme." },
      { id: "bts-sio", diploma: "BTS SIO — SLAM software track", school: "La Châtaigneraie, Mesnil-Esnard", year: "2016", description: "Software solutions and business applications." },
    ] satisfies Education[],
    languages: [
      { name: "French", level: "native" },
      { name: "English", level: "B2, reads and writes technical material regularly" },
    ],
    skillsSection: {
      eyebrow: "Toolkit",
      title: "Skills for shipping, not checkbox filling",
      description: "A modern stack backed by a strong understanding of product, from MVP to operations.",
      education: "Education",
      languages: "Languages",
    },
    skills: [
      { name: "Leadership & collaboration", skills: ["Project management", "IT strategy", "Requirements gathering", "Business analysis", "Vendor coordination", "Agile / Scrum", "Training", "User support"] },
      { name: "Frontend", skills: ["React", "Next.js", "TypeScript", "JavaScript", "Tailwind CSS", "HTML5 / CSS3", "Responsive Design", "UX", "Product discovery", "MVP scoping", "Rapid prototyping"] },
      { name: "Backend & data", skills: ["Node.js", "Supabase", "PostgreSQL", "REST APIs", "SQL", "Auth", "Storage", "RLS", "Realtime", "Stripe", "Data modelling"] },
      { name: "AI & quality", skills: ["Generative AI", "LLM", "RAG / CAG", "AI coding agents", "Testing & code review", "Project instructions", "Retrieval evaluation", "Jest", "Git / GitHub", "CI/CD", "Docker", "Vercel", "Lua"] },
    ] satisfies SkillCategory[],
    footer: {
      eyebrow: "Available to talk",
      title: "Let’s build something useful",
      text: "I am looking for an IT project manager or full-stack developer role, remote or in Normandy, France.",
      /** Left out on an upright phone, where the scene needs the room. */
      more: "I am most useful where both are needed: understanding the need, running the delivery and building it myself, with AI as a working tool. I am also open to application manager and Product Engineer roles.",
      email: "Email me",
      github: "View GitHub",
    },
  },
} as const;

export const personalInfo: PersonalInfo = cvContent.fr.personal;
export const experiences: Experience[] = [...cvContent.fr.experiences];
export const education: Education[] = [...cvContent.fr.education];
export const skillCategories: SkillCategory[] = [...cvContent.fr.skills];

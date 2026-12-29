import type { Locale } from "./cv-data";

/** The printed résumé: same facts as the website, in one line each. Same wording and layout as the résumés sent with applications. */
export interface CvDocument {
  title: string;
  availability: string;
  headings: { profile: string; experience: string; skills: string; education: string };
  profile: string;
  experiences: { title: string; period: string; company: string; summary: string; points: string[] }[];
  skills: { name: string; items: string[] }[];
  education: { diploma: string; school: string }[];
}

export const CV_DOCUMENT: Record<Locale, CvDocument> = {
  fr: {
    title: "Chef de projet IT et développeur full-stack",
    availability: "Disponible dès à présent · télétravail ou Normandie",
    headings: { profile: "Profil", experience: "Expériences professionnelles", skills: "Compétences", education: "Formations" },
    profile: "9 ans d’expérience en informatique depuis 2016, dont 7 ans responsable informatique d’une PME industrielle et 2 ans chef de projet en alternance chez Renault. Je mène les projets du cahier des charges à la mise en service et je construis des applications web avec React et Next.js.",
    experiences: [
      {
        title: "Développeur Full-Stack JS/TS",
        period: "2024 – aujourd’hui",
        company: "Indépendant · projets personnels mis en production",
        summary: "Premiers projets commencés en parallèle de mon poste salarié.",
        points: [
          "BonneOccaz.fr (bêta) : annonces automobiles et assistant IA (RAG)",
          "RevGuessr.com (en ligne) : jeu web multijoueur sur les bruits moteur",
          "Normandie-Structures.fr (en ligne) : site trilingue, accueil en 3D",
          "Paddock Studio (sortie en préparation) : application pour Assetto Corsa",
          "Livraisons cadrées : spécifications, revue de code, tests et CI/CD",
        ],
      },
      {
        title: "Responsable informatique",
        period: "2018 – 2025",
        company: "Normandie Structures · Normandie",
        summary: "Pilotage autonome du SI, des besoins métier au déploiement.",
        points: [
          "Audit et gestion du SI : parc, logiciels, réseau et solutions métier",
          "Recueil des besoins, cahiers des charges et choix des solutions",
          "Pilotage de projets : planning, budget, recette, reporting à la direction",
          "Encadrement des prestataires et gestion des risques",
          "Formation, conduite du changement, support et incidents",
        ],
      },
      {
        title: "Chef de projet en alternance",
        period: "2016 – 2018",
        company: "Renault Cléon · Cléon (76)",
        summary: "Deux applications métier industrielles, en ASP.NET MVC (C#) et en PHP.",
        points: [
          "Recueil des besoins et spécifications fonctionnelles",
          "Développement et tests en méthode Agile",
          "Conception et exploitation des bases MySQL et SQL Server",
        ],
      },
    ],
    skills: [
      { name: "Gestion de projet", items: ["Recueil des besoins", "Cahier des charges", "Spécifications fonctionnelles", "Planning et budget", "Recette", "Méthode Agile"] },
      { name: "Pilotage SI", items: ["Audit du SI", "Encadrement des prestataires", "Conduite du changement", "Support et formation"] },
      { name: "Développement", items: ["React", "Next.js", "TypeScript", "Node.js", "Supabase", "PostgreSQL", "Docker"] },
      { name: "IA & qualité", items: ["IA générative", "LLM", "RAG / CAG", "Tests et revues de code"] },
      { name: "Langues", items: ["Français : langue maternelle", "Anglais : B2"] },
    ],
    education: [
      { diploma: "Responsable en ingénierie des logiciels — titre RNCP niveau 6 (Bac+4)", school: "CESI Rouen · en alternance · 2018" },
      { diploma: "BTS SIO - option SLAM", school: "La Châtaigneraie, Mesnil-Esnard · 2016" },
    ],
  },
  en: {
    title: "IT Project Manager and Full-Stack Developer",
    availability: "Available now · remote or Normandy, France",
    headings: { profile: "Profile", experience: "Work experience", skills: "Skills", education: "Education" },
    profile: "9 years in IT since 2016: 7 years as IT manager of an industrial SME and 2 years as an apprentice project manager at Renault. I take projects from specifications to go-live and build web applications with React and Next.js.",
    experiences: [
      {
        title: "Full-Stack JS/TS Developer",
        period: "2024 – Present",
        company: "Independent · personal projects taken to production",
        summary: "First projects started alongside my salaried job.",
        points: [
          "BonneOccaz.fr (beta): car listings and an AI assistant (RAG)",
          "RevGuessr.com (live): multiplayer web game about engine sounds",
          "Normandie-Structures.fr (live): trilingual website with a 3D home page",
          "Paddock Studio (release in preparation): app for Assetto Corsa",
          "Structured delivery: specifications, code review, tests and CI/CD",
        ],
      },
      {
        title: "IT Manager",
        period: "2018 – 2025",
        company: "Normandie Structures · Normandy, France",
        summary: "Sole owner of the IT systems, from business needs to deployment.",
        points: [
          "IT audit and operations: hardware, software, network, business apps",
          "Requirements gathering, specifications and choice of solutions",
          "Project management: schedule, budget, acceptance, reporting",
          "Vendor supervision and risk management",
          "Training, change management, support and incidents",
        ],
      },
      {
        title: "Apprentice Project Manager",
        period: "2016 – 2018",
        company: "Renault Cléon · Cléon, France",
        summary: "Two industrial business applications, in ASP.NET MVC (C#) and PHP.",
        points: [
          "Requirements gathering and functional specifications",
          "Agile development and testing",
          "Design and operation of MySQL and SQL Server databases",
        ],
      },
    ],
    skills: [
      { name: "Project management", items: ["Requirements gathering", "Specifications", "Schedule and budget", "Acceptance testing", "Agile"] },
      { name: "IT management", items: ["IT audit", "Vendor supervision", "Change management", "Support and training"] },
      { name: "Development", items: ["React", "Next.js", "TypeScript", "Node.js", "Supabase", "PostgreSQL", "Docker"] },
      { name: "AI & quality", items: ["Generative AI", "LLM", "RAG / CAG", "Testing and code review"] },
      { name: "Languages", items: ["French: native", "English: B2"] },
    ],
    education: [
      { diploma: "Software Engineering Manager — French national qualification, RNCP / EQF level 6 (4 years of higher education)", school: "CESI Rouen · work-study · 2018" },
      { diploma: "BTS SIO - SLAM software track", school: "La Châtaigneraie, Mesnil-Esnard · 2016" },
    ],
  },
};

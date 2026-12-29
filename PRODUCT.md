# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Recruteurs, responsables techniques et responsables produit qui évaluent Bryan Dupressoir pour des postes de chef de projet IT, de développeur full-stack JavaScript/TypeScript ou de Product Engineer.
- Leur tâche principale est de comprendre rapidement son positionnement, vérifier ses réalisations et télécharger un CV exploitable par un ATS.

## Product Purpose

Ce portfolio-CV présente un profil capable de transformer un besoin métier en produit numérique livré de bout en bout. Il doit permettre de comprendre le parcours, examiner BonneOccaz comme preuve concrète, consulter les compétences et prendre contact ou télécharger le CV en français ou en anglais.

## Positioning

Bryan se positionne comme chef de projet IT et développeur full-stack : il combine pilotage de projet, cadrage et conception rapide de MVP démontrables, UX, développement React/Next.js, architecture Supabase/PostgreSQL, livraison en production, exploitation des systèmes d’information et connaissance du secteur automobile.

## Operating Context

- Le portfolio est consulté sur ordinateur et mobile, avec ou sans 3D.
- Les visiteurs peuvent basculer entre le français et l’anglais, visiter BonneOccaz et GitHub, contacter Bryan et télécharger un CV PDF. Un seul CV par langue, qui couvre les deux métiers.
- Le CV PDF doit rester lisible, professionnel, compact et compatible avec l’analyse ATS.

## Capabilities and Constraints

- Application Next.js 16, React 19, TypeScript et Tailwind CSS 4.
- Contenu bilingue français/anglais. Le CV PDF a ses propres textes, plus courts, dans `src/lib/cv-document.ts` ; les tests vérifient que les postes, périodes et employeurs concordent avec le site.
- BonneOccaz possède deux usages IA distincts : un conseiller automobile pour préciser le besoin et trouver un véhicule, et un assistant d’aide sur la plateforme, fondé sur un module RAG/CAG. Ce dernier ne consulte ni le Web ni les données personnelles des comptes.
- La page à plat (sans 3D) contient tout le contenu ; la scène 3D n’ajoute que de la mise en scène.
- Ne jamais inventer de métriques, d’utilisateurs, de trafic, de performances ou de résultats non vérifiés.

## Brand Commitments

- Nom : Bryan Dupressoir.
- Ton direct, crédible, autonome et orienté produit livré.
- Personnage 3D de Bryan dès l’accueil, dans un style de film d’animation. Photo de profil (`public/Profil.png`) en bas de page seulement.
- Preuves principales : BonneOccaz (`https://bonneoccaz.fr`) et GitHub (`https://github.com/braiion`).
- Localisation publique limitée à Vandrimare, Normandie.

## Evidence on Hand

- 9 ans d’expérience en informatique depuis 2016 : 2 ans chef de projet en alternance chez Renault, puis 7 ans responsable informatique chez Normandie Structures.
- Trois projets automobiles conçus depuis 2024 : BonneOccaz (bêta), RevGuessr (en ligne) et Paddock Studio (sortie en préparation).
- Site web de Normandie Structures (`https://www.normandie-structures.fr`), réalisé par Bryan : Next.js, React, TypeScript, Tailwind CSS et Three.js. Accueil en 3D, une quarantaine de projets, trois langues.
- Les projets ont commencé en parallèle du poste chez Normandie Structures en 2024–2025 (confirmation de Bryan).
- Capacité à transformer rapidement un besoin en MVP présentable, à recueillir les retours puis à faire évoluer la solution vers la production.
- Expériences documentées chez Normandie Structures et Renault Cléon.
- Formation CESI : Responsable en ingénierie des logiciels, titre RNCP niveau 6 (Bac+4), et BTS SIO option SLAM.
- Aucun chiffre de trafic ou résultat commercial vérifié ne doit être inventé.
- Données RAG/CAG fournies par Bryan : 97 FAQ publiques, 11 sections Pro, jusqu’à quatre sources vers un LLM (fournisseur volontairement non nommé en public), recherche plein texte/similarité PostgreSQL avec secours local.
- Un pilote de 32 questions contrôle le classement du document attendu parmi les trois premiers résultats, avec un seuil de 90 % pour la recherche locale. Ce seuil ne mesure pas l’exactitude des réponses générées.
- Les tests décrits par Bryan couvrent citations inventées, injections et séparation public/Pro ; leur exécution n’est pas attestée par les tests de ce dépôt.

## Product Principles

1. Montrer les produits livrés avant d’énumérer les technologies.
2. Relier chaque compétence à une responsabilité concrète de découverte, construction ou exploitation.
3. Préserver une lecture rapide pour le recruteur et une profondeur suffisante pour le responsable technique.
4. Garder les mêmes faits sur le portfolio et dans les CV PDF.
5. Préférer la précision factuelle aux formulations surdimensionnées.

## Accessibility & Inclusion

L’interface doit rester utilisable au clavier, respecter les préférences de réduction des mouvements, maintenir des contrastes lisibles sur chaque couleur de section et s’adapter aux petits écrans sans masquer l’information essentielle.

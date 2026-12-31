# Bryan Dupressoir — Portfolio et CV

Portfolio bilingue destiné aux recruteurs : parcours informatique, réalisations,
compétences, contact et CV PDF d’une page. Un personnage 3D de Bryan accompagne la
visite, à côté d’une voiture, à travers BonneOccaz, RevGuessr, Paddock Studio et le
site de Normandie Structures.

## Fonctionnalités

- Français sur `/`, anglais sur `/en`, avec HTML, titre, description et URL canonique propres à chaque langue.
- Accueil centré sur le profil : personnage adossé à la voiture, nom, métier, disponibilité et CV à télécharger. La photo est en bas de page, avec le contact.
- À l’accueil, le glissement horizontal déplace la caméra autour de Bryan. Au défilement, la lumière de la verrière suit sa marche. Chaque projet affiche ses captures sur deux écrans. On peut alors tourner la voiture à la main ou au clavier.
- Une capture du studio apparaît immédiatement. La carrosserie passe du gris au jaune pendant le chargement. Si le visiteur défile, un message signale que la scène se prépare encore. Sans WebGL, le contenu reste accessible sur une page classique.
- Navigation au clavier, préférences de mouvement réduit et raccourcis vers le haut et le CV à lire sur la page (`#cv`).
- BonneOccaz : conseiller automobile IA et assistant d’aide sur la plateforme présentés comme deux usages distincts.
- Export `/api/cv?lang=fr` ou `lang=en`, avec texte sélectionnable, liens cliquables et langue déclarée.
- Aperçus de partage `/og?lang=fr` et `lang=en`, sitemap et robots.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, three.js et jsPDF.
Police unique Hanken Grotesk, hébergée avec le site par `next/font`.

Node.js 22 et npm. Installation depuis le fichier de verrouillage :

```sh
npm ci
npm run dev -- --port 3016
```

Ouvrir `http://localhost:3016`. Aucun compte, service externe ou secret n’est nécessaire
pour exécuter ce portfolio. Les liens vers BonneOccaz et GitHub restent externes.

## Structure

- `src/lib/cv-data.ts` : contenu FR/EN du site, liens publics partagés avec le PDF.
- `src/lib/cv-document.ts` : textes du CV PDF, en une ligne par fait. Un test vérifie que postes, périodes et employeurs sont les mêmes que sur le site.
- `src/lib/contact.ts` : coordonnées, encodées pour ne pas figurer en clair dans les pages.
- `src/app/(fr)/` et `src/app/en/` : deux racines HTML localisées, pour conserver `/` en français.
- `src/components/Portfolio.tsx` : composition de la page.
- `src/components/ui/ShowroomScene.tsx` et `src/lib/showroom/` : scène 3D, chargée à part après la page.
- `src/components/ui/SceneStart.tsx` : téléchargement des fichiers 3D dès l’ouverture, et avancement affiché.
- `public/showroom/` : voiture, personnage et poses, compressés, et images fixes de l’accueil. Provenance et licences dans `ASSETS.md`.
- `src/components/features/` : accueil, projets, méthode, parcours, compétences, contact.
- `src/lib/portfolio-metadata.ts` : métadonnées et correspondances linguistiques.
- `src/lib/generate-cv-pdf.ts` et `cv-fonts.ts` : mise en page A4 avec contrôle des limites imprimables, police intégrée.
- `scripts/cv-pdf.mjs` : compilation temporaire du générateur avec TypeScript déjà installé, puis export des PDF.
- `tests/cv-pdf.test.mjs` : contrôles des deux langues, liens, concordance avec le site et dépassements.
- `DESIGN.md` et `PRODUCT.md` : direction visuelle et contraintes de contenu.

Les langues ont chacune un layout racine. Leur changement effectue un chargement
complet : l’URL sélectionnée reste partageable et conserve sa langue au rechargement.
Les PDF sont générés à la demande par l’API et lors du build pour les fichiers locaux.

## Validation

```sh
npm run test
npm run lint
npm run build
npm run typecheck
npm run start -- --port 3016
node scripts/verify-site.mjs http://localhost:3016
```

Le build régénère les deux fichiers `output/pdf/CV_Bryan_DUPRESSOIR_FR.pdf` et
`CV_Bryan_DUPRESSOIR_EN.pdf`. `npm run pdf:generate` permet de les produire seuls.
Les deux documents sont validés avant d’écraser les exports. Un texte trop long pour
la page fait échouer la génération, afin qu’il soit corrigé avant publication.

Les images fixes et masques de peinture `public/showroom/studio*.webp` proviennent de la scène. Si la
pose, le cadrage ou la lumière de l’accueil change, elles sont à refaire, sinon le
passage à la 3D se voit.

Le contrôle HTTP vérifie les pages localisées et leurs métadonnées, les deux PDF,
les images de partage, le sitemap, robots et une route absente renvoyant 404.
Après une modification de contenu, inspecter également les PDF rendus et le site
sur ordinateur/mobile : les tests ne garantissent pas à eux seuls la qualité visuelle
ou la compatibilité avec tous les logiciels de recrutement.

## Contenu et confidentialité

Ne pas inventer de chiffres, de résultats ni de compétences. RevGuessr (second
produit, rendu public en novembre 2026) et Paddock Studio s’appuient sur la
documentation de leurs dépôts. La présentation du site de Normandie Structures
s’appuie sur le site en ligne et sur son code. Les informations techniques du
module d’aide BonneOccaz ont été fournies par Bryan : corpus versionné, accès public/Pro,
recherche documentaire et garde-fous. Le seuil du pilote de recherche locale ne
doit pas être présenté comme un taux d’exactitude des réponses générées.

La description de BonneOccaz ne signifie pas que son assistant ou son corpus
sont intégrés à ce dépôt. Ce portfolio ne contient que leur présentation publique.

## Publication

Vercel peut utiliser `npm run build`. Vérifier le commit déployé, les checks CI et
les routes publiques séparément : un build local réussi ne prouve pas un déploiement.

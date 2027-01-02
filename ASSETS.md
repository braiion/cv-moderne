# Shipping Asset Provenance

This inventory covers raster assets shipped from `public/` and `src/app/`. The portrait and favicon were verified on 2026-08-28; the showroom files were added on 2026-12-28 and 2026-12-29. The project screenshots in `public/work/` are Bryan's own captures of BonneOccaz, RevGuessr and Paddock Studio; the Normandie Structures ones, added on 2026-12-29, are described below. The SVG files in `public/` are vectors and are outside this inventory.

## `public/Profil.png`

- **SHA-256:** `6BF456A0E30957B008833EAC9D117A73973A4AE11A21AFC954CD6EB0467F31F6`
- **Usage:** Bryan Dupressoir's portrait, in the contact section at the bottom of the page. It is imported by `src/components/features/Contact.tsx` and rendered with Next.js `Image`.
- **Source and provenance:** personal portrait supplied directly by Bryan Dupressoir, the subject and repository owner. The current tracked history records the file in commit `9ac8e0bf7440794549436f20c011c7cb19396800` dated 2026-08-21 (`feat: redesign portfolio and improve PDF export`).
- **Permission / license basis:** Bryan Dupressoir owns or is authorized to use the portrait and has authorized its use in this portfolio/CV repository. No third-party or open-source license is asserted for reuse outside that authorization.
- **Transformation disclosure:** the file was not transformed in this redesign. It keeps the origin metadata (C2PA) that it was supplied with.

## `src/app/favicon.ico`

- **SHA-256:** `2B8AD2D33455A8F736FC3A8EBF8F0BDEA8848AD4C0DB48A2833BD0F9CD775932`
- **Usage:** application favicon discovered automatically by the Next.js App Router from `src/app/favicon.ico` and served as browser/site identity.
- **Source and provenance:** incumbent project asset authored or owned by the repository author. It has been present since the initial commit `684f84775557e23d574696e93193ab28381ce7bf` dated 2026-03-27 (`feat: CV Moderne - Interactive portfolio with Next.js 16`).
- **Permission / license basis:** repository-author-owned project identity asset, authorized for use with this portfolio. No external license or third-party attribution is required by the evidence on hand.
- **Transformation disclosure:** the favicon was not modified in this redesign.

## `public/showroom/car.glb.gz`

- **SHA-256:** `75FD3CCBA489A4D3D58549E2402B775A8F2B4A3EAB487F4F2F8F7A7587C20487`
- **Usage:** the car of the 3D showroom, loaded by `src/lib/showroom/scene.ts`.
- **Source and provenance:** "[FREE] BMW M3 E30" by Martin Trafas (TinoD2), https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422, taken from Bryan's RevGuessr 3D library.
- **Permission / license basis:** CC BY 4.0, checked on Sketchfab on 2026-12-28. The author, source, licence and changes must stay visible on the page: see `src/components/features/Contact.tsx`. The licence does not cover car brands.
- **Transformation disclosure:** brand badges, wheel-centre logos and tyre lettering removed, geometry and textures lightened with glTF-Transform, wheel textures redone, then compressed with meshoptimizer and gzip. Paint and other materials are replaced at runtime.

## `public/showroom/avatar-anim.glb.gz`

- **SHA-256:** `4D6C3E072EE1631F174800E15E4C7C83C935D4497A6BD984062928E0AA6AA23A`
- **Usage:** the 3D character of Bryan, loaded by `src/lib/showroom/scene.ts`.
- **Head:** generated with Tripo, on Bryan's paid account, from a four-view character sheet that he made with an AI image generator after his own likeness, then retouched in Blender. Bryan supplied it for this site and knows that the file can be downloaded from it.
- **Hands and body proportions:** Human Base Meshes v1.4.1, Blender Studio, CC0, reshaped.
- **Clothes and shoes:** drawn for this project, no third-party model.
- **Transformation disclosure:** assembled and rigged in Blender, compressed with meshoptimizer and gzip. The photographs and the raw scan of Bryan used to make it are not in this repository.

## `public/showroom/clips.glb.gz`

- **SHA-256:** `5676CACCC332105A3DBD3C7B6D1952FE7FE3A47A7CF9C73C9F7ED437D43FC96B`
- **Usage:** the poses of the character, one per stage, made for this project.
- **Walk:** it is not in this file but in `src/lib/showroom/avatar-motion.ts`. Its trunk and arms come from `m_walk_neutral_03` of the Microsoft Rocketbox Avatar Library, https://github.com/microsoft/Microsoft-Rocketbox, MIT, notice below. Legs and pelvis were made for this project.

## `public/showroom/welcome*.webp`

- **SHA-256:** `welcome` `7FA4F79DC426686997FEF8BC7BA11032238A1350A76833C53BCFB3AA5986BEE3`, `welcome-band` `79A03368B5B70C50F5C6EF29F416C34AA5D99DB3E0226C7C61BFB61D2CCBA740`, `welcome-paint` `F7BB1E0A7D7E21123F30CC0D3554CE87BEACBAC3FDAEC57B877092F24D755FF8`, `welcome-band-paint` `F5BD1B46C0B9E541F79E3213804338E74EC81D4CF82E0D94429921B79159C83D`
- **Usage:** legacy opening frames and paint masks. Kept for reference and no longer requested by the portfolio.
- **Source and license:** captures of the 3D scene of this project, so the licences of the car and of the character apply.

## `public/showroom/studio.webp` and `studio-band.webp`

- **SHA-256** — wide `C46005C8B0C350D83CCA4427745C7084033130BB84232DCB2162953E30308D9B`, compact `6BB97BFE7A29285E9FF6CF5B4438567147CC2711DE1E0398F9FD69AA590707E8`.
- **Usage** — opening frame displayed by Hero until the first live frame and when WebGL is unavailable. The gallery, skyline, waveform, shutters and structural bays are generated in `src/lib/showroom/studio.ts` without additional asset files.
- **Source and permission** — captures of this project's Three.js canvas with the existing Bryan avatar and the modified BMW M3 E30 by Martin Trafas (TinoD2), CC BY 4.0, credited in Contact. The studio, sunlight and reflections are procedural. The licenses above apply. No external textures or new models.
- **Transformation** — Chromium, reduced motion at the top of the French page, canvas only, 2052 × 900 and 886 × 528 (viewport 886 × 1056). Encoded as WebP with Sharp at quality 91.

## `public/showroom/studio-paint.webp` and `studio-band-paint.webp`

- Wide SHA-256 `7DC142F8DC94E839C25235D99124AFFD5C97CB9DA29D43EE6835EB18D18874C9`, compact SHA-256 `21E9C359B611980E42B804252FBAE3ACF0F6C882674C6AD9F994986E6805CAD4`.
- Hero masks the grey copy of each opening still to the visible painted panels. The two masks are 12,218 bytes together.
- Rendered from the same Three.js scene and cameras as the studio stills. The BMW M3 E30 by Martin Trafas (TinoD2) is licensed under CC BY 4.0, with credit and modifications listed in Contact. The character is used under the permissions above.
- The body paint was rendered in white with the occluding geometry and background black. Sharp stored that coverage in the alpha channel of lossless WebP images at 2052 × 900 and 886 × 528. Regenerate with the opening stills when the car, pose or camera changes.

## `public/showroom/studio-tall.webp` and `studio-tall-paint.webp`

- **SHA-256:** still `EEF74C33AA236A02AFB6C865DE1A878ABDECCE0AD67B65829E95054EBDE69FA0`, paint `ADA1B74E89656CAA875715CB4F1CB1905D56A968F88ACFE66305075274BA809B`.
- **Usage:** opening still and paint mask of upright phones and tablets, used by Hero like the two pairs above.
- **Source and license:** same Three.js scene, car and character as the other studio stills. The same terms and credits apply.
- **Transformation:** headless Chrome, reduced motion at the top of the French page, viewport 800 × 1000 at 1.5x, canvas only. Still resized to 960 × 1200, WebP quality 83. Mask rendered with the body paint in white and everything else in black, stored in the alpha channel of a 600 × 750 lossless WebP.

## `public/work/normandie-structures-*.webp`

- **SHA-256:** desktop `1333D32657DA8A96E082BACE9F255A2E6B1EDDA1BC815DFD00ADEF26987441B9`, mobile `40CDBF1BE57C5C12F4C9672D8F472D66D10042A450C71AB2A3B22297E5640115`
- **Usage:** screens of the Normandie Structures stage, imported by `src/components/Portfolio.tsx` and reused by the 3D scene.
- **Source and provenance:** unedited captures of the live home page, https://www.normandie-structures.fr/, taken on 2026-12-29 in headless Chrome: 1600x1000 at the top of the page, and 390x844 at 1.5x once the 3D structure is assembled. Converted to WebP, quality 72.
- **Permission / license basis:** Bryan built the site and asked for these captures in his portfolio. The company name, logo and content shown belong to Normandie Structures.
- **Transformation disclosure:** format conversion only.

## `src/app/og/portrait.jpg`

- **SHA-256:** `F1B332BB3BCD5B63A9EF1509D462577D3B6AB3255849F5DC8AB807260F12F69E`
- **Usage:** portrait of the sharing image served by `src/app/og/route.tsx`.
- **Source and provenance:** 504x630 JPEG resized from `public/Profil.png`, same permission.

## `src/app/og/hanken-grotesk-*.ttf`

- **Usage:** the site typeface in the sharing image, which cannot read the variable web font.
- **Source and license:** Hanken Grotesk (SIL Open Font License 1.1), Latin subset, weights 500 and 800 cut from the file served by `next/font`.

## `src/lib/cv-fonts.ts`

- **Usage:** the typeface of the PDF résumé, embedded in it.
- **Source and license:** Roboto Regular and Medium, Copyright 2011 The Roboto Project Authors, SIL Open Font License 1.1 (https://openfontlicense.org), cut down to Western European letters.

## Notices

`src/lib/showroom/avatar-motion.ts` holds data from the Microsoft Rocketbox Avatar Library. `src/lib/showroom/meshopt.ts` reads the format of meshoptimizer. Both are under the MIT License:

> Copyright (c) 2020 Microsoft
>
> Copyright (c) 2016-2024 Arseny Kapoulkine
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Maintenance Rule

If one of these files is replaced or transformed, update this file in the same change with the new SHA-256, source, transformation method, usage, and permission basis. Add every new image or model shipped from `public/` or `src/app/` before release.

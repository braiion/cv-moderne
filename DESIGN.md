---
name: "Bryan Dupressoir — Showroom"
description: "A portfolio staged as a showroom: Bryan as a 3D character leaning on a car that changes colour with each project, then a plain white résumé."
colors:
  studio: "#f3f3f1"
  bonneoccaz: "#5b2be0"
  revguessr: "#d3141d"
  paddock-studio: "#c2c9c7"
  normandie-structures: "#0073b5"
  night: "#0a0a0c"
  paint: "#ffc21a"
  ink: "#111111"
  paper: "#ffffff"
typography:
  title:
    fontFamily: "Hanken Grotesk, Helvetica Neue, Arial, sans-serif"
    fontWeight: 800
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Hanken Grotesk, Helvetica Neue, Arial, sans-serif"
    fontSize: "17px"
    lineHeight: 1.55
rounded:
  control: "10px"
spacing:
  gutter: "clamp(20px, 3.6vw, 64px)"
  resume-section: "clamp(72px, 9vw, 140px)"
components:
  button:
    backgroundColor: "transparent"
    height: "50px"
    padding: "0 24px"
    rounded: "{rounded.control}"
  button-solid:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
---

# Design System: Showroom

## 1. Overview

Bryan is the subject. The first screen shows him as a 3D character, in the style of an animated film, leaning on the wing of the car, with his name, role, experience, availability and two actions beside him. As the page scrolls he walks from one project to the next: a light gate repaints the car, the project colour floods the room and the real screenshots rise from the floor. The résumé follows on plain white. At the end the room goes dark, the headlights light up the contact section and Bryan's photo appears, once, at the bottom.

Page order: hero, BonneOccaz, RevGuessr, Paddock Studio, Normandie Structures, résumé (method, experience, skills, project details, other projects), contact.

## 2. Two layouts, one content

The server sends a complete flat page: coloured sections, a still of the welcome, flat screenshots. Where the scene can run, `SceneStart` sets `data-scene="wait"` before the first paint: the page takes its final layout at once and asks for the 3D files. The still (`public/showroom/welcome*.webp`) is a capture of the first image of the scene, in the same place. While the files arrive, its car goes from grey to yellow behind a line of light, and a small label gives the progress. `data-scene="on"` then hides the still. Take the stills again whenever the pose, the framing or the light of the welcome changes. No WebGL, a loading error, a lost graphics context, no JavaScript or the browser's data saver all leave the flat page. Nothing may exist only in 3D.

Below 900px the scene sits above the text instead of beside it, and the figure stays in view at every stage, transitions included. The value is shared by `COMPACT_WIDTH` in `stages.ts` and the media query in `globals.css`.

## 3. Colour

One colour per stage, defined in `src/lib/showroom/stages.ts` and mirrored as `--stage-room` in `globals.css`. White text on violet, red, blue and night; ink on studio, grey and paper. The palette is fixed: there is no light/dark switch.

## 4. Typography

One family everywhere, sharing image included: Hanken Grotesk, 800 for titles, 700 for the role and buttons, 600 for facts, regular for reading. Hierarchy comes from size and weight only. The name is a normal page title, never a giant display. No text below 14px.

## 5. Shape and components

Buttons, labels, photo and flat screenshots share one 10px radius (`--radius`). 2px rules, no cards, no drop shadows on the interface, no icons. Buttons are outlined, solid for the main action, underlined for secondary links. Lists are separated by hairlines.

## 6. Motion

- The scroll position drives the scene. The figure walks to its next place with real steps, and shifts, looks and blinks a little when it rests.
- The figure touches what it leans on: soft contact shades under the hand, the body, the hem and the shoes (`shade.ts`) fade as the parts move apart. They never fall on the face.
- The first screen keeps the car secondary: it never stands in front of the figure.
- The car follows the pointer directly, keeps its momentum and returns to its pose when the visitor scrolls on. Left and right arrow keys do the same.
- Reduced motion: no walk and no camera travel, one fixed view and pose per stage.
- Rendering stops when nothing moves or the résumé covers the scene. The resolution follows what the device can draw (`sharpness.ts`).

## 7. Rules

- Keep factual copy in `src/lib/cv-data.ts` for the site and `src/lib/cv-document.ts` for the PDF, with the same facts. Stage texts are short versions; the complete lists stay in the résumé part.
- Keep the car credit in the contact section while the model is used (CC BY 4.0), and keep the model free of brand badges.
- E-mail, phone and town never appear in the server HTML (`src/lib/contact.ts`).
- Do not name a specific AI vendor or model in public copy; say "IA", "LLM" or "agents de code IA".

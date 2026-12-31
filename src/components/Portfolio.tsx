import Contact from "@/components/features/Contact";
import Experience from "@/components/features/Experience";
import Hero from "@/components/features/Hero";
import Method from "@/components/features/Method";
import ProjectDetails from "@/components/features/ProjectDetails";
import ProjectStage from "@/components/features/ProjectStage";
import Skills from "@/components/features/Skills";
import SceneStart from "@/components/ui/SceneStart";
import ShowroomScene from "@/components/ui/ShowroomScene";
import { cvContent, type Locale } from "@/lib/cv-data";
import { MODEL_FILES, MODELS } from "@/lib/showroom/files";
import bonneOccazDesktop from "../../public/work/bonneoccaz-desktop.webp";
import bonneOccazMobile from "../../public/work/bonneoccaz-mobile.webp";
import normandieDesktop from "../../public/work/normandie-structures-desktop.webp";
import normandieMobile from "../../public/work/normandie-structures-mobile.webp";
import paddockDesktop from "../../public/work/paddock-studio-desktop.webp";
import paddockMobile from "../../public/work/paddock-studio-mobile.webp";
import revGuessrDesktop from "../../public/work/revguessr-desktop.webp";
import revGuessrMobile from "../../public/work/revguessr-mobile.webp";

export default function Portfolio({ locale }: { locale: Locale }) {
  const { showroom, project, projectsSection, otherProjects, personal } = cvContent[locale];
  const { shortcuts } = showroom;
  const [revGuessr, paddockStudio, normandieStructures] = otherProjects;
  // Page order is also the order of the 3D stages (see lib/showroom/stages.ts).
  const projects = [
    {
      id: "projects",
      name: project.name,
      status: project.status,
      ...showroom.stages.bonneoccaz,
      link: { href: personal.bonneOccaz, label: projectsSection.visit },
      detailsId: "bonneoccaz-details",
      desktop: bonneOccazDesktop,
      mobile: bonneOccazMobile,
      desktopAlt: showroom.bonneOccazAlt.desktop,
      mobileAlt: showroom.bonneOccazAlt.mobile,
      caption: projectsSection.showcase,
    },
    {
      id: "revguessr",
      name: revGuessr.name,
      status: revGuessr.status,
      ...showroom.stages.revguessr,
      link: { href: personal.revGuessr, label: projectsSection.otherVisit },
      detailsId: "revguessr-details",
      desktop: revGuessrDesktop,
      mobile: revGuessrMobile,
      ...revGuessr.showcase,
    },
    {
      id: "paddock-studio",
      name: paddockStudio.name,
      status: paddockStudio.status,
      ...showroom.stages["paddock-studio"],
      detailsId: "paddock-studio-details",
      desktop: paddockDesktop,
      mobile: paddockMobile,
      ...paddockStudio.showcase,
    },
    {
      id: "normandie-structures-site",
      name: normandieStructures.name,
      status: normandieStructures.status,
      ...showroom.stages["normandie-structures-site"],
      link: { href: personal.normandieStructures, label: projectsSection.otherVisit },
      detailsId: "normandie-structures-site-details",
      desktop: normandieDesktop,
      mobile: normandieMobile,
      ...normandieStructures.showcase,
    },
  ];

  return (
    // SceneStart sets data-scene on this element before React takes over.
    <div className="showroom" suppressHydrationWarning>
      <a href="#main-content" className="skip-link">{locale === "fr" ? "Aller au contenu" : "Skip to content"}</a>
      <ShowroomScene label={showroom.sceneLabel} loading={showroom.loading} models={MODELS} />
      <main id="main-content" tabIndex={-1}>
        <Hero locale={locale} />
        <SceneStart files={MODEL_FILES} />
        {projects.map((item, index) => (
          <ProjectStage key={item.id} {...item} detailsLabel={showroom.details} isFirst={index === 0} hint={index === 0 ? showroom.turnHint : undefined} />
        ))}
        <div id="cv" className="resume" tabIndex={-1} data-cover>
          <Method locale={locale} />
          <Experience locale={locale} />
          <Skills locale={locale} />
          <ProjectDetails locale={locale} />
        </div>
      </main>
      <Contact locale={locale} />
      <nav className="quick-links" aria-label={shortcuts.label}>
        <a href="#hero" aria-label={shortcuts.top} title={shortcuts.top}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 10l6-6 6 6M10 4v13" />
          </svg>
        </a>
        <a href="#cv" aria-label={shortcuts.resume} title={shortcuts.resume}>{shortcuts.short}</a>
      </nav>
    </div>
  );
}

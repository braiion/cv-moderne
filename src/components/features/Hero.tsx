import type { CSSProperties } from "react";
import { getImageProps } from "next/image";
import { cvContent, type Locale } from "@/lib/cv-data";
import welcome from "../../../public/showroom/studio.webp";
import welcomeBand from "../../../public/showroom/studio-band.webp";
import welcomeTall from "../../../public/showroom/studio-tall.webp";
import paint from "../../../public/showroom/studio-paint.webp";
import paintBand from "../../../public/showroom/studio-band-paint.webp";
import paintTall from "../../../public/showroom/studio-tall-paint.webp";

export default function Hero({ locale }: { locale: Locale }) {
  const { personal, hero, nav, showroom } = cvContent[locale];
  const otherLocale = locale === "fr" ? "en" : "fr";
  const name = `${personal.firstName} ${personal.lastName[0]}${personal.lastName.slice(1).toLowerCase()}`;

  // Stills of the 3D scene, one per layout: they hold its place while it loads, and stay when it cannot run.
  const { props: wide } = getImageProps({ src: welcome, alt: "", unoptimized: true });
  const { props: tall } = getImageProps({ src: welcomeTall, alt: "", unoptimized: true });
  const { props: band } = getImageProps({ src: welcomeBand, alt: "", unoptimized: true, loading: "eager", fetchPriority: "high" });

  const sources = (
    <>
      <source media="(min-width: 900px)" srcSet={wide.src} width={wide.width} height={wide.height} />
      <source media="(orientation: portrait)" srcSet={tall.src} width={tall.width} height={tall.height} />
    </>
  );

  return (
    <section id="hero" className="stage stage--hero" data-stage data-look="cinema">
      <div className="hero__stills" style={{
        "--paint-wide": `url(${paint.src})`,
        "--paint-band": `url(${paintBand.src})`,
        "--paint-tall": `url(${paintTall.src})`,
      } as CSSProperties}>
        <picture>
          {sources}
          <img {...band} className="hero__still" alt={showroom.welcomeAlt} />
        </picture>
        {/* The browser shares the same image. Only the painted panels of this copy are visible. */}
        <picture>
          {sources}
          <img {...band} className="hero__still hero__primer" alt="" />
        </picture>
      </div>
      <header className="topbar">
        <nav aria-label={locale === "fr" ? "Navigation principale" : "Primary navigation"}>
          <a href="#projects">{nav.projects}</a>
          <a href="#experience">{nav.experience}</a>
          <a href="#skills">{nav.skills}</a>
          <a href={otherLocale === "en" ? "/en" : "/"} hrefLang={otherLocale} lang={otherLocale}>{showroom.otherLanguage}</a>
        </nav>
      </header>
      <div className="stage__text hero__text" data-panel>
        {/* On an upright phone this part fills the first screen, and the pitch follows. On wide screens the pitch stands in the middle. */}
        <div className="hero__first">
          <h1>{name}</h1>
          <p className="hero__role">{personal.title.split(/(\S+-\S+)/).map((part, index) => index % 2 ? <span key={part}>{part}</span> : part)}</p>
          <p className="hero__facts">{hero.availability}</p>
          <div className="actions">
            <a className="button button--solid" href={`/api/cv?lang=${locale}`} download>{hero.secondaryCta}</a>
            <a className="button" href="#contact">{nav.contact}</a>
          </div>
        </div>
        <p>{showroom.pitch}</p>
      </div>
      <p className="orbit-hint">{locale === "fr" ? "Glisser pour déplacer la caméra" : "Drag to move the camera"}</p>
    </section>
  );
}

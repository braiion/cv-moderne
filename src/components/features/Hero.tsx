import type { CSSProperties } from "react";
import { getImageProps } from "next/image";
import { cvContent, type Locale } from "@/lib/cv-data";
import welcome from "../../../public/showroom/studio.webp";
import welcomeBand from "../../../public/showroom/studio-band.webp";
import paint from "../../../public/showroom/studio-paint.webp";
import paintBand from "../../../public/showroom/studio-band-paint.webp";

export default function Hero({ locale }: { locale: Locale }) {
  const { personal, hero, nav, showroom } = cvContent[locale];
  const otherLocale = locale === "fr" ? "en" : "fr";
  const name = `${personal.firstName} ${personal.lastName[0]}${personal.lastName.slice(1).toLowerCase()}`;

  // Stills of the 3D scene, one per layout: they hold its place while it loads, and stay when it cannot run.
  const { props: wide } = getImageProps({ src: welcome, alt: "", unoptimized: true });
  const { props: band } = getImageProps({ src: welcomeBand, alt: "", unoptimized: true, loading: "eager", fetchPriority: "high" });

  const source = <source media="(min-width: 900px)" srcSet={wide.src} width={wide.width} height={wide.height} />;

  return (
    <section id="hero" className="stage stage--hero" data-stage data-look="cinema">
      <div className="hero__stills" style={{
        "--paint-wide": `url(${paint.src})`,
        "--paint-band": `url(${paintBand.src})`,
      } as CSSProperties}>
        <picture>
          {source}
          <img {...band} className="hero__still" alt={showroom.welcomeAlt} />
        </picture>
        {/* The browser shares the same image. Only the painted panels of this copy are visible. */}
        <picture>
          {source}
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
        <h1>{name}</h1>
        <p className="hero__role">{personal.title.split(/(\S+-\S+)/).map((part, index) => index % 2 ? <span key={part}>{part}</span> : part)}</p>
        <p>{showroom.pitch}</p>
        <p className="hero__facts">{hero.availability}</p>
        <div className="actions">
          <a className="button button--solid" href={`/api/cv?lang=${locale}`} download>{hero.secondaryCta}</a>
          <a className="button" href="#contact">{nav.contact}</a>
        </div>
      </div>
      <p className="orbit-hint">{locale === "fr" ? "Glisser pour déplacer la caméra" : "Drag to move the camera"}</p>
    </section>
  );
}

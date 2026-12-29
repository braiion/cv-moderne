import type { Metadata } from "next";
import { shared, type Locale } from "./cv-data";

export function portfolioMetadata(locale: Locale): Metadata {
  const title = locale === "fr"
    ? "Bryan Dupressoir — Chef de projet IT et développeur full-stack"
    : "Bryan Dupressoir — IT Project Manager and Full-Stack Developer";
  const description = locale === "fr"
    ? "Chef de projet IT et développeur full-stack : 7 ans de pilotage SI, puis des produits web menés de l’idée à la production. BonneOccaz, RevGuessr, parcours et CV."
    : "IT project manager and full-stack developer: 7 years running IT systems, then web products taken from idea to production. BonneOccaz, RevGuessr, experience and résumé.";
  const path = locale === "fr" ? "/" : "/en";
  return {
    metadataBase: new URL(shared.portfolio),
    title,
    description,
    authors: [{ name: "Bryan Dupressoir", url: shared.portfolio }],
    alternates: {
      canonical: path,
      languages: { fr: "/", en: "/en", "x-default": "/" },
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: path,
      locale: locale === "fr" ? "fr_FR" : "en_GB",
      alternateLocale: locale === "fr" ? "en_GB" : "fr_FR",
      images: [{ url: `/og?lang=${locale}`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [`/og?lang=${locale}`] },
  };
}

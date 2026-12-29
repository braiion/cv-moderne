import { cvContent, type Locale } from "@/lib/cv-data";

export default function Experience({ locale }: { locale: Locale }) {
  const { experienceSection, experiences } = cvContent[locale];

  return (
    <section id="experience" aria-labelledby="experience-title">
      <h2 id="experience-title">{experienceSection.title}</h2>
      <p className="lead">{experienceSection.description}</p>
      {experiences.map((experience) => (
        <article key={experience.id} className="entry">
          <p className="entry__mark">{experience.period}</p>
          <div className="entry__summary">
            <h3>{experience.title}</h3>
            <p>{experience.company}{"location" in experience && `, ${experience.location}`}</p>
            <p>{experience.description}</p>
            {"note" in experience && <p>{experience.note}</p>}
            <p className="entry__tags">{experience.tags.join(", ")}</p>
          </div>
          <ul>{experience.missions.map((mission) => <li key={mission}>{mission}</li>)}</ul>
        </article>
      ))}
    </section>
  );
}

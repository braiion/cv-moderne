import { cvContent, type Locale } from "@/lib/cv-data";

export default function Skills({ locale }: { locale: Locale }) {
  const { skills, skillsSection, education, languages } = cvContent[locale];

  return (
    <section id="skills" aria-labelledby="skills-title">
      <h2 id="skills-title">{skillsSection.title}</h2>
      <p className="lead">{skillsSection.description}</p>
      <div className="columns columns--skills">
        {skills.map((category) => (
          <div key={category.name}>
            <h3>{category.name}</h3>
            <p>{category.skills.join(", ")}</p>
          </div>
        ))}
      </div>
      <div className="columns columns--education">
        <div>
          <h3>{skillsSection.education}</h3>
          {education.map((item) => (
            <p key={item.id}><strong>{item.diploma}</strong><br />{item.school}, {item.year}. {item.description}</p>
          ))}
        </div>
        <div>
          <h3>{skillsSection.languages}</h3>
          {languages.map((language) => <p key={language.name}><strong>{language.name}</strong>, {language.level}</p>)}
        </div>
      </div>
    </section>
  );
}

import { cvContent, type Locale } from "@/lib/cv-data";

interface EntryProps {
  id: string;
  mark: string;
  name: string;
  meta: string;
  description: string;
  tags: readonly string[];
  features: readonly string[];
}

function ProjectEntry({ id, mark, name, meta, description, tags, features }: EntryProps) {
  return (
    <article id={id} className="entry">
      <p className="entry__mark">{mark}</p>
      <div className="entry__summary">
        <h3>{name}</h3>
        <p>{meta}</p>
        <p>{description}</p>
        <p className="entry__tags">{tags.join(", ")}</p>
      </div>
      <ul>{features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
    </article>
  );
}

/** Everything the full-screen stages leave out: complete feature lists, stacks and the RAG/CAG assistant. */
export default function ProjectDetails({ locale }: { locale: Locale }) {
  const { project, projectsSection, otherProjects } = cvContent[locale];

  return (
    <>
      <section aria-labelledby="project-title">
        <h2 id="project-title">{projectsSection.title}</h2>
        <p className="lead">{projectsSection.description}</p>
        <ProjectEntry
          id="bonneoccaz-details"
          mark={project.status}
          name={project.name}
          meta={projectsSection.role}
          description={project.description}
          tags={project.tags}
          features={project.features}
        />
        <div className="columns columns--halves">
          {projectsSection.examples.map((example) => (
            <div key={example.title}>
              <h3>{example.title}</h3>
              <p>{example.body}</p>
            </div>
          ))}
        </div>
        <details className="fold">
          <summary>{projectsSection.technicalDetails}</summary>
          <div className="columns columns--halves">
            <p>{projectsSection.aiScope}</p>
            <p>{projectsSection.corpus}</p>
            <p>{projectsSection.safeguards}</p>
            <p>{projectsSection.evaluation}</p>
          </div>
        </details>
      </section>
      <section aria-labelledby="other-projects-title">
        <h2 id="other-projects-title">{projectsSection.otherTitle}</h2>
        <p className="lead">{projectsSection.otherDescription}</p>
        {otherProjects.map((item) => (
          <ProjectEntry
            key={item.id}
            id={`${item.id}-details`}
            mark={item.status}
            name={item.name}
            meta={item.kind}
            description={item.description}
            tags={item.tags}
            features={item.features}
          />
        ))}
      </section>
    </>
  );
}

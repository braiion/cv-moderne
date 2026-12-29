import { cvContent, type Locale } from "@/lib/cv-data";

export default function Method({ locale }: { locale: Locale }) {
  const { methodSection } = cvContent[locale];

  return (
    <section id="method" aria-labelledby="method-title">
      <h2 id="method-title">{methodSection.title}</h2>
      <p className="lead">{methodSection.description}</p>
      <dl className="method">
        {methodSection.steps.map((step) => (
          <div key={step.title}>
            <dt>{step.title}</dt>
            <dd>{step.body}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

import Image, { type StaticImageData } from "next/image";

interface ProjectStageProps {
  id: string;
  name: string;
  status: string;
  description: string;
  features: readonly string[];
  link?: { href: string; label: string };
  detailsId: string;
  detailsLabel: string;
  /** The first project is one scroll away: its screenshots are loaded with the page. */
  isFirst: boolean;
  /** Shown only while the 3D scene runs. */
  hint?: string;
  desktop: StaticImageData;
  mobile: StaticImageData;
  desktopAlt: string;
  mobileAlt: string;
  caption: string;
}

/** One project, one full-screen stage. The flat screenshots give way to the 3D screens, which show the same images. */
export default function ProjectStage(props: ProjectStageProps) {
  const { id, name, status, description, features, link, detailsId, detailsLabel, isFirst, hint } = props;
  // Low priority: the picture and the text of the welcome come first.
  const loading = isFirst ? { loading: "eager", fetchPriority: "low" } as const : {};

  return (
    <section id={id} className={`stage stage--project stage--${id}`} data-stage aria-labelledby={`${id}-title`}>
      <div className="stage__text" data-panel>
        <p className="stage__status">{status}</p>
        <h2 id={`${id}-title`}>{name}</h2>
        <p>{description}</p>
        <ul>{features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        <div className="actions">
          {link && <a className="button" href={link.href} target="_blank" rel="noreferrer">{link.label}</a>}
          <a className="button button--bare" href={`#${detailsId}`}>{detailsLabel}<span className="sr-only">, {name}</span></a>
        </div>
        {hint && <p className="stage__hint">{hint}</p>}
      </div>
      <figure className="stage__shots">
        <div className="stage__screens">
          <Image src={props.desktop} alt={props.desktopAlt} sizes="(min-width: 900px) 70vw, 100vw" quality={90} {...loading} />
          <Image src={props.mobile} alt={props.mobileAlt} sizes="24vw" quality={90} {...loading} />
        </div>
        <figcaption>{props.caption}</figcaption>
      </figure>
    </section>
  );
}

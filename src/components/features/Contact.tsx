import Image from "next/image";
import { Location, MailButton, RevealEmail } from "@/components/ui/Contact";
import { CAR_MODEL_URL } from "@/lib/showroom/credit";
import { cvContent, type Locale } from "@/lib/cv-data";
import portrait from "../../../public/Profil.png";

export default function Contact({ locale }: { locale: Locale }) {
  const { footer, personal, hero, showroom } = cvContent[locale];
  const { credit } = showroom;

  return (
    <footer id="contact" className="stage stage--contact" data-stage>
      <div className="stage__text">
        <h2>{footer.title}</h2>
        <p>{footer.text} <span className="contact__more">{footer.more}</span></p>
        <div className="actions">
          <MailButton className="button button--solid">{footer.email}</MailButton>
          <a className="button" href={`/api/cv?lang=${locale}`} download>{hero.secondaryCta}</a>
          <a className="button button--bare" href={personal.github} target="_blank" rel="noreferrer">{footer.github}</a>
        </div>
        <p className="contact-email"><RevealEmail label={showroom.showEmail} /><span><Location /></span></p>
      </div>
      <Image className="contact__photo" src={portrait} alt={showroom.portraitAlt} sizes="150px" />
      <p className="credit">
        {credit.before}<a href={CAR_MODEL_URL} target="_blank" rel="noreferrer">{credit.model}</a>{credit.author}
        <a href={credit.licenseUrl} target="_blank" rel="license noreferrer">{credit.license}</a>{credit.changes}
      </p>
    </footer>
  );
}

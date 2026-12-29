import { jsPDF } from "jspdf";
import { revealContact } from "./contact";
import { shared, type Locale } from "./cv-data";
import { CV_DOCUMENT } from "./cv-document";
import { ROBOTO_MEDIUM, ROBOTO_REGULAR } from "./cv-fonts";

const GREEN = "#2f6b4f";
const INK = "#1d2420";
const MUTED = "#46504a";

/** A4, in points. */
const PAGE = { width: 595.28, height: 841.89, marginX: 40, marginY: 36 };
const SIDE_WIDTH = 165;
const GAP = 18;
/** Space between blocks: the first value that fits on one page is used. The text itself never shrinks. */
const SPACINGS = [2, 1.7, 1.4, 1.2, 1];
/** Height of a line and place of its baseline, for a text of one point. */
const LINE = 1.465;
const BASELINE = 0.93;

/** Web addresses quoted in a sentence. Lower-case endings only: "ASP.NET" is not one. */
const ADDRESS = /((?:[A-Za-z0-9-]+\.)+(?:fr|com))/;
const LINKS: Record<string, string> = {
  "BonneOccaz.fr": shared.bonneOccaz,
  "RevGuessr.com": shared.revGuessr,
  "Normandie-Structures.fr": shared.normandieStructures,
};

interface Style {
  size?: number;
  bold?: boolean;
  color?: string;
  /** Left shift of the lines after the first one. */
  hanging?: number;
}

/** One-page résumé. Text extraction reads the main column, then the side one: job title, dates, company, results. */
export function buildCvPdf(locale: Locale, generatedAt = new Date()) {
  for (const spacing of SPACINGS) {
    const doc = layOut(locale, spacing, generatedAt);
    if (doc) return doc;
  }
  throw new Error("CV PDF: the text does not fit on one page.");
}

/** Null when the text runs past the end of the page. */
function layOut(locale: Locale, spacing: number, generatedAt: Date) {
  const cv = CV_DOCUMENT[locale];
  const name = `${shared.firstName} ${shared.lastName}`;
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  doc.addFileToVFS("Roboto-Regular.ttf", ROBOTO_REGULAR);
  doc.addFileToVFS("Roboto-Medium.ttf", ROBOTO_MEDIUM);
  doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
  doc.addFont("Roboto-Medium.ttf", "Roboto", "bold");
  doc.setProperties({ title: `CV ${name}`, subject: cv.title, author: name });
  doc.setCreationDate(generatedAt);
  doc.setLanguage(locale === "fr" ? "fr-FR" : "en-GB");

  const setStyle = ({ size = 10, bold = false, color = INK }: Style) => {
    doc.setFont("Roboto", bold ? "bold" : "normal").setFontSize(size).setTextColor(color);
  };

  /** Text runs side by side, each one with its link, if any. */
  const drawRuns = (runs: { text: string; url?: string; color?: string }[], x: number, top: number, style: Style) => {
    const { size = 10 } = style;
    for (const { text, url, color } of runs) {
      setStyle({ ...style, color: color ?? style.color });
      const width = doc.getTextWidth(text);
      if (x + width > PAGE.width - PAGE.marginX + 0.5) throw new Error(`CV PDF: "${text.slice(0, 50)}" is wider than the page.`);
      doc.text(text, x, top + size * BASELINE);
      if (url) doc.link(x, top, width, size * LINE, { url });
      x += width;
    }
  };

  const createColumn = (x: number, width: number, top: number) => {
    let y = top;
    return {
      space: (points: number) => { y += points; },
      /** On the line just written, at the right end of the column. */
      aside: (text: string, style: Style) => {
        setStyle(style);
        drawRuns([{ text }], x + width - doc.getTextWidth(text), y - 10 * LINE + 0.6, style);
      },
      text: (text: string, style: Style = {}) => {
        const { size = 10, hanging = 0 } = style;
        setStyle(style);
        const lines: string[] = doc.splitTextToSize(text, width - hanging);
        for (const [index, line] of lines.entries()) {
          drawRuns(line.split(ADDRESS).filter(Boolean).map((part) => (
            LINKS[part] ? { text: part, url: LINKS[part], color: GREEN } : { text: part }
          )), x + (index ? hanging : 0), y, style);
          y += size * LINE;
        }
      },
      end: () => y,
    };
  };
  type Column = ReturnType<typeof createColumn>;

  const heading = (column: Column, text: string) => {
    column.space(11 * spacing);
    column.text(text.toUpperCase(), { size: 11, bold: true, color: GREEN });
    column.space(4 * spacing);
  };

  // --- heading: the job first, then the name, as on the résumés sent with applications
  const top = createColumn(PAGE.marginX, PAGE.width - 2 * PAGE.marginX, PAGE.marginY);
  top.text(cv.title, { size: 20, bold: true, color: GREEN });
  top.space(3);
  top.text(name, { size: 13, bold: true });
  top.space(2);
  top.text(cv.availability, { color: MUTED });
  top.space(4);
  const [email, phone, address] = [revealContact("email"), revealContact("phone"), revealContact("address")];
  const contactLines = [
    [{ text: email, url: `mailto:${email}` }, { text: phone, url: `tel:+33${phone.replace(/\D/g, "").slice(1)}` }, { text: address }],
    [shared.portfolio, shared.bonneOccaz, shared.revGuessr, shared.github, shared.linkedIn].map((url) => (
      { text: url.replace(/^https:\/\/(www\.)?/, ""), url }
    )),
  ];
  for (const line of contactLines) {
    const runs = line.flatMap((run, index) => (index ? [{ text: "   ·   " }, run] : [run]));
    drawRuns(runs, PAGE.marginX, top.end(), { size: 9, color: MUTED });
    top.space(9 * LINE + 1);
  }
  top.space(6 * spacing);
  doc.setDrawColor(GREEN).setLineWidth(1.5).line(PAGE.marginX, top.end(), PAGE.width - PAGE.marginX, top.end());

  // --- main column
  const main = createColumn(PAGE.marginX, PAGE.width - 2 * PAGE.marginX - SIDE_WIDTH - GAP, top.end());
  heading(main, cv.headings.profile);
  main.text(cv.profile);
  heading(main, cv.headings.experience);
  for (const { title, period, company, summary, points } of cv.experiences) {
    main.text(title, { bold: true });
    main.aside(period, { size: 9, color: MUTED });
    main.text(company, { size: 9, color: MUTED });
    main.space(2 * spacing);
    main.text(summary);
    main.space(spacing);
    for (const point of points) {
      main.space(2 * spacing);
      // The bullet is text, not a drawing: extracted text keeps each result on its own line.
      main.text(`• ${point}`, { hanging: 6 });
    }
    main.space(8 * spacing);
  }

  // --- side column
  const side = createColumn(PAGE.width - PAGE.marginX - SIDE_WIDTH, SIDE_WIDTH, top.end());
  heading(side, cv.headings.skills);
  for (const { name: group, items } of cv.skills) {
    side.text(group.toUpperCase(), { size: 9, bold: true, color: GREEN });
    for (const item of items) {
      side.space(0.5 * spacing);
      side.text(item, { size: 9 });
    }
    side.space(6 * spacing);
  }
  heading(side, cv.headings.education);
  for (const { diploma, school } of cv.education) {
    side.text(diploma, { size: 9, bold: true });
    side.text(school, { size: 9, color: MUTED });
    side.space(6 * spacing);
  }

  const lastSpace = 8 * spacing;
  return Math.max(main.end() - lastSpace, side.end() - 6 * spacing) <= PAGE.height - PAGE.marginY ? doc : null;
}

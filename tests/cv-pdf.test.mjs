import assert from "node:assert/strict";
import test from "node:test";
import { loadPdfSources } from "../scripts/cv-pdf.mjs";

const { buildCvPdf, CV_DOCUMENT, cvContent, shared } = loadPdfSources();
const date = new Date("2026-09-09T12:00:00Z");

for (const locale of ["fr", "en"]) {
  test(`${locale}: one-page CV with working link annotations`, () => {
    const doc = buildCvPdf(locale, date);
    assert.equal(doc.getNumberOfPages(), 1);
    const pdf = doc.output();
    for (const url of [shared.portfolio, shared.bonneOccaz, shared.revGuessr, shared.normandieStructures, shared.github, shared.linkedIn, "mailto:", "tel:+33"]) {
      assert.ok(pdf.includes(`/URI (${url}`), `Missing clickable link: ${url}`);
    }
    assert.ok(pdf.includes(`/Lang (${locale === "fr" ? "fr-FR" : "en-GB"})`));
  });

  test(`${locale}: Docker is listed once among the skills on both versions`, () => {
    const web = cvContent[locale].skills.flatMap(({ skills }) => skills);
    const pdf = CV_DOCUMENT[locale].skills.flatMap(({ items }) => items);
    for (const skills of [web, pdf]) assert.equal(skills.filter((skill) => skill === "Docker").length, 1);
  });

  test(`${locale}: the CV and the website tell the same career`, () => {
    const { title, experiences } = CV_DOCUMENT[locale];
    assert.equal(title, cvContent[locale].personal.title);
    const career = (list) => list.map((item) => `${item.title} ${item.period.toLowerCase().replaceAll("—", "–")}`);
    assert.deepEqual(career(experiences), career(cvContent[locale].experiences));
    const employers = cvContent[locale].experiences.slice(1).map(({ company }) => company);
    employers.forEach((company, index) => assert.ok(experiences[index + 1].company.startsWith(company)));
  });
}

test("rejects a text too long for one page instead of clipping it", () => {
  const original = CV_DOCUMENT.fr.profile;
  try {
    CV_DOCUMENT.fr.profile = "Texte de parcours trop long. ".repeat(500);
    assert.throws(() => buildCvPdf("fr", date), /does not fit/);
  } finally {
    CV_DOCUMENT.fr.profile = original;
  }
});

test("rejects a heading wider than the page", () => {
  const original = shared.github;
  try {
    shared.github = `https://github.com/${"long".repeat(40)}`;
    assert.throws(() => buildCvPdf("en", date), /wider than the page/);
  } finally {
    shared.github = original;
  }
});

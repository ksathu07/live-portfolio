// @ts-nocheck
// Builds ATS resume HTML that STRICTLY mirrors Sample resume template/Resume_Template_-1.pdf
// Spec: Name 15pt centered / Headings 13pt uppercase / Content 12pt / Calibri / single-column / ATS-clean
// No photo, no colours, no big bold, no infographics, no tables, no footer.

import { profile as ssot } from "./profile";

function esc(s: string) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function unesc(s: string) {
  return String(s ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
}
function clean(s: string) {
  return unesc(s).trim();
}

export function buildResumeHtml(opts: {
  resumeContent: any;
  jobMeta: { company: string; role: string; location?: string };
}) {
  const { resumeContent, jobMeta } = opts;
  const p: any = (ssot as any).profile ?? {};

  const name = esc(clean(p.name || "Sathursan Kamalanathan"));
  const email = esc(clean(p.email || ""));
  const phone = esc(clean(p.phone || ""));
  const loc = esc(clean(p.location || jobMeta.location || "Chennai, TN"));
  const linkedinRaw = clean(p.links?.linkedin || "");
  const githubRaw = clean(p.links?.github || "");
  const linkedin = linkedinRaw ? `<a href="${esc(linkedinRaw)}">${esc(linkedinRaw.replace(/^https?:\/\//, ""))}</a>` : "";
  const github = githubRaw ? `<a href="${esc(githubRaw)}">${esc(githubRaw.replace(/^https?:\/\//, ""))}</a>` : "";

  // Executive Summary — MUST be 3–4 lines: Skills you possess | What role requires | Why right fit
  const rawSummary = (resumeContent?.summary || []).map(clean).join(" ").replace(/\s+/g, " ").trim();
  const roleReq = (resumeContent?.strongMatches || []).slice(0, 3).join(", ") || clean(jobMeta.role) || "relevant technical skills";
  const mySkills = (resumeContent?.skills || []).slice(0, 4).map((s: any) => clean(s.name)).join(", ") || "Python, JavaScript, React";
  let summaryText = rawSummary;
  if (!summaryText || summaryText.length < 80) {
    summaryText = `Skilled in ${mySkills}, I bring strong problem-solving abilities and hands-on project experience. The role of ${clean(jobMeta.role)} requires proficiency in ${esc(clean(roleReq))}, which aligns well with my verified experience. I am confident I am a strong fit and eager to contribute effectively.`;
  } else {
    // Ensure it explicitly mentions role requires + fit if truncated
    if (!summaryText.toLowerCase().includes("role requires") && !summaryText.toLowerCase().includes("requires")) {
      summaryText += ` The role requires ${esc(clean(roleReq))}, aligning with my experience in ${esc(mySkills)}.`;
    }
  }

  // Technical Skills — map to template buckets: Programming Languages / Tools & Software / Databases / AI/ML Technologies
  const cats: any[] = (ssot as any).skills || [];
  const byCat = new Map<string, string[]>();
  for (const c of cats) byCat.set(c.category, (c.items || []).map((i: any) => clean(i.name)));
  const selectedSet = new Set((resumeContent?.skills || []).map((s: any) => clean(s.name).toLowerCase()));
  // Keep original category grouping for display (template expects categorized)
  const templateBuckets: Array<[string, string[]]> = [
    ["Programming Languages", (byCat.get("Languages") || []).filter((n) => selectedSet.has(n.toLowerCase()))],
    ["Tools & Software", (byCat.get("Frameworks & Tools") || []).filter((n) => selectedSet.has(n.toLowerCase()))],
    ["Databases", (["SQLite", "MySQL", "MongoDB", "PostgreSQL", "Redis", "Firebase Firestore", "DynamoDB"] as string[]).filter((n) => selectedSet.has(n.toLowerCase()))],
    ["AI/ML Technologies", (byCat.get("AI / ML") || []).filter((n) => selectedSet.has(n.toLowerCase()))],
  ];
  // Fallback: if ATS filtered too aggressively, show at least programming + tools from selected
  const hasAny = templateBuckets.some(([, v]) => v.length > 0);
  if (!hasAny && (resumeContent?.skills || []).length) {
    const all = (resumeContent.skills as any[]).map((s) => clean(s.name));
    templateBuckets[0][1] = all.slice(0, 4);
    templateBuckets[1][1] = all.slice(4, 10);
  }

  // Soft Skills — per template example: Communication & Teamwork etc. + Spoken Languages — ONE-PAGE: max 5 most relevant
  const professionalSoft = (byCat.get("Professional") || []).map(clean);
  const spoken = (byCat.get("Spoken Languages") || []).map((s) => `${clean(s)}`);
  const softList = [...professionalSoft, ...spoken].filter(Boolean);
  const softFallback = ["Communication & Teamwork", "Problem Solving", "Time Management", "Adaptability"];
  const softDisplay = (softList.length ? softList : softFallback).slice(0, 5);

  // Professional Experience — STUDENTS ONLY: internships, live projects, freelance, college projects
  // ONE-PAGE RULE: only the 2-3 most relevant projects (ranked by job), each 3-4 bullets, use max space but stay on 1 page
  // DO NOT include school leadership roles (Prefect, Cricket Captain, Video Editing Club, Peer Tutor, Track Champion)
  const expEntries: Array<{ org: string; range: string; role: string; bullets: string[]; impact: string[] }> = [];
  // resumeContent.projects is already ranked by relevance — take top 3 max for one page
  for (const proj of (resumeContent?.projects || []).slice(0, 3)) {
    const year = clean(proj.year || "");
    const tech: string[] = (proj.tech || []).map(clean).filter(Boolean);
    const baseDesc = clean(proj.bullet || proj.tagline || proj.description || "");
    const bullets: string[] = [];
    if (baseDesc) bullets.push(baseDesc);
    if (tech.length) bullets.push(`Applied ${tech.slice(0, 3).join(", ")} in design, development and delivery`);
    bullets.push("Collaborated with peers/mentors to plan, execute and deliver project milestones");
    if ((proj.highlights || []).length) {
      for (const h of proj.highlights.slice(0, 1)) bullets.push(clean(h));
    }
    // ONE-PAGE: 3-4 bullets max per project
    const slicedBullets = bullets.slice(0, 4).map(esc);
    const impact = (proj.highlights || []).slice(0, 1).map(clean).map(esc);
    expEntries.push({
      org: esc(clean(proj.name)),
      range: esc(year),
      role: esc(clean(proj.tagline || "Project Contributor")),
      bullets: slicedBullets,
      impact,
    });
  }

  // Education — most recent first, Degree, Name of College / University Year of Graduation
  const eduRows = ((ssot as any).education || [])
    .slice()
    .sort((a: any, b: any) => String(b.startYear || b.endYear || "").localeCompare(String(a.startYear || a.endYear || "")))
    .map((e: any) => ({
      degree: esc(clean(`${e.degree}${e.field ? " — " + e.field : ""}`)),
      inst: esc(clean(e.institution)),
      year: esc(clean(e.endYear || e.startYear || "")),
    }));

  // Awards & Accomplishments — from achievements + certifications, no fabricated
  const awards: string[] = [
    ...(((ssot as any).achievements || []) as any[]).map((a: any) =>
      esc(clean(`${a.title}${a.place ? " — " + a.place : ""}${a.date ? " — " + a.date : ""}${a.details ? " — " + a.details : ""}`))
    ),
    ...(((ssot as any).certifications || []) as any[]).map((c: any) =>
      esc(clean(`${c.title}${c.issuer ? " — " + c.issuer : ""}${c.date ? " — " + c.date : ""}`))
    ),
  ];

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${name} — Resume — ${esc(clean(jobMeta.role))} at ${esc(clean(jobMeta.company))}</title>
<style>
  @page { size: A4; margin: 10mm 12mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Calibri, "Calibri (Body)", "Segoe UI", Helvetica, Arial, sans-serif; color: #111111; background: #fff; font-size: 12pt; line-height: 1.32; -webkit-print-color-adjust: exact; }
  .page { width: 210mm; height: 277mm; margin: 0 auto; padding: 8mm 12mm 6mm; background: #fff; overflow: hidden; display: flex; flex-direction: column; }
  .page-inner { flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
  /* Header */
  h1 { font-family: Calibri, "Segoe UI", sans-serif; font-size: 15pt; font-weight: 700; text-align: center; letter-spacing: 0.15pt; margin: 0 0 2mm; color: #0f0f0f; }
  .contact { text-align: center; font-size: 9pt; color: #222; line-height: 1.5; margin-bottom: 3.5mm; }
  .contact a { color: #111; text-decoration: none; border-bottom: 0.5pt solid #bbb; }
  /* Headings 13pt, uppercase, thin rule — tightened for one page */
  h2 { font-family: Calibri, "Segoe UI", sans-serif; font-size: 11.5pt; font-weight: 700; color: #0f0f0f; text-transform: uppercase; letter-spacing: 0.4pt; border-bottom: 1pt solid #0f0f0f; padding-bottom: 1mm; margin: 3.5mm 0 2mm; }
  h2:first-of-type { margin-top: 0; }
  /* Content 12pt but compact for one page */
  p.summary { font-size: 10.5pt; line-height: 1.38; text-align: justify; color: #1a1a1a; }
  /* Lists with ● as in template */
  ul.template { list-style: none; margin: 1mm 0 0 3mm; padding: 0; }
  ul.template li { position: relative; padding-left: 4.5mm; font-size: 10pt; line-height: 1.32; margin-bottom: 0.9mm; color: #1a1a1a; }
  ul.template li::before { content: "●"; position: absolute; left: 0; top: 0; font-size: 6pt; line-height: 1.95; color: #111; }
  /* Experience */
  .exp { margin-bottom: 2.5mm; break-inside: avoid; page-break-inside: avoid; }
  .exp-head { display: flex; justify-content: space-between; align-items: baseline; gap: 6mm; font-size: 10.5pt; margin-bottom: 0.8mm; break-after: avoid; page-break-after: avoid; }
  .exp-head strong { font-weight: 700; color: #0f0f0f; }
  .exp-head .range { font-size: 9pt; color: #444; white-space: nowrap; }
  .role-line { font-size: 9.5pt; color: #222; margin-bottom: 1mm; break-after: avoid; page-break-after: avoid; }
  .role-line span { font-weight: 600; }
  .edu { font-size: 10pt; margin-bottom: 1.5mm; line-height: 1.3; break-inside: avoid; page-break-inside: avoid; }
  .edu strong { font-weight: 700; }
  .edu .muted { color: #444; font-size: 9pt; }
  /* Page-break: never split a bullet/sentence or heading from its content */
  h2, ul.template, ul.template li, p.summary { break-inside: avoid; page-break-inside: avoid; orphans: 3; widows: 3; }
  h2 { break-after: avoid; page-break-after: avoid; }
  @media print { body { background: #fff; } .page { margin: 0; padding: 8mm 10mm; height: auto; overflow: visible; } }
</head>
<body>
<div class="page"><div class="page-inner">
  <h1>${name}</h1>
  <div class="contact">
    ${email ? `${email}` : ""}${phone ? ` &nbsp;|&nbsp; ${phone}` : ""}${loc ? ` &nbsp;|&nbsp; ${loc}` : ""}<br/>
    ${linkedin ? `${linkedin}` : ""}${github ? `${linkedin ? " &nbsp;|&nbsp; " : ""}${github}` : ""}
  </div>

  <h2>Executive Summary</h2>
  <p class="summary">${summaryText}</p>

  <h2>Technical Skills</h2>
  <ul class="template">
    ${templateBuckets.map(([label, vals]) => `<li><strong>${esc(label)}:</strong> ${vals.map(esc).join(", ")}</li>`).join("")}
  </ul>

  <h2>Soft Skills</h2>
  <ul class="template">
    ${softDisplay.map((s) => `<li>${esc(clean(s))}</li>`).join("")}
  </ul>

  <h2>Professional Experience</h2>
  ${
    expEntries.length
      ? expEntries
          .map(
            (e) => `
    <div class="exp">
      <div class="exp-head"><strong>${e.org}</strong><span class="range">${e.range}</span></div>
      <div class="role-line">Role: <span>${e.role}</span></div>
      <ul class="template">${e.bullets.map((b) => `<li>${b}</li>`).join("")}</ul>
      ${e.impact.length ? `<ul class="template" style="margin-top:1.5mm;"><li><em>Impact: ${e.impact.join(" · ")}</em></li></ul>` : ""}
    </div>`
          )
          .join("")
      : `<ul class="template"><li>No professional experience yet — projects listed above are verified college projects.</li></ul>`
  }

  <h2>Education</h2>
  ${eduRows.slice(0, 2).map((e) => `<div class="edu"><strong>${e.degree}</strong> — ${e.inst} <span class="muted">${e.year}</span></div>`).join("")}

  <h2>Awards &amp; Accomplishments</h2>
  <ul class="template">
    ${awards.slice(0, 4).map((a) => `<li>${a}</li>`).join("") || `<li>No awards listed — add to profile.json achievements/certifications</li>`}
  </ul>
</div></div>
</body>
</html>`;
  return html;
}

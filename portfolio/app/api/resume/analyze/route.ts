// @ts-nocheck
import { NextRequest, NextResponse } from "next/server";
import { profile as ssotProfile } from "@/lib/profile";

// ---------- helpers ----------
function lc(s: unknown) { return String(s ?? "").toLowerCase().trim(); }
function escapeRegex(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function dedupe<T>(arr: T[]): T[] { return [...new Set(arr)]; }

// ---------- JD parser (port of scripts/resume/jd-parser.mjs, no fs) ----------
function parseJobDescription(jdText: string, jdUrl: string | null = null) {
  if (!jdText || jdText.trim().length === 0) throw new Error("Job description text is required");
  const text = jdText.trim();
  const requirements: any = {
    technical: { required: [], preferred: [] },
    softSkills: { required: [], preferred: [] },
    experience: { years: null, internship: false, project: false, domain: [] },
    education: { level: null },
    keywords: { required: [], preferred: [] },
    responsibilities: [],
    company: null as string | null,
    role: null as string | null,
    sourceUrl: jdUrl,
  };

  const firstLine = text.split("\n")[0] ?? "";
  const companyPattern = /^([A-Z][A-Za-z0-9\s&.'-]{2,30}(?:\s+[A-Z][A-Za-z0-9\s&.'-]{1,10})?)\s+is\s+seeking/i;
  const companyMatch = firstLine.match(companyPattern);
  if (companyMatch) requirements.company = companyMatch[1].trim();
  else {
    const altMatch = text.match(/^([A-Z][A-Za-z0-9\s&.'-]{3,40})\s+(?:is|are)\s+(?:seeking|hiring|looking for)/i);
    if (altMatch) requirements.company = altMatch[1].trim();
  }

  const looksLikeCompany = (str: string) => {
    if (!requirements.company) return false;
    return str.toLowerCase().includes(requirements.company.toLowerCase());
  };
  let role: string | null = null;
  const roleAfterKW = text.match(/(?:position|role|job)\s+(.+?)(?:\n|(?=\s+responsibilities))(?:$|\s+required)/i);
  if (roleAfterKW?.[1]) {
    let candidate = roleAfterKW[1].trim().replace(/\s+\d+[+\s]?years?[^.]*$/i, "").trim().replace(/\s+(?:required|responsibilities)$/i, "").trim();
    if (!looksLikeCompany(candidate)) {
      const w = candidate.split(/\s+/);
      candidate = w.slice(0, 4).join(" ");
      const jobTypes = ["engineer","developer","intern","analyst","specialist","manager","director","lead","architect","designer"];
      const hasJobType = jobTypes.some((t) => candidate.toLowerCase().includes(t));
      if (hasJobType || candidate.split(/\s+/).length <= 4) role = candidate;
    }
  }
  if (!role) {
    const seekingPattern = text.match(/^(.+?)\s+is\s+seeking\s+a\s+(.+?)(?:\n|$)/i);
    if (seekingPattern) {
      let potentialRole = seekingPattern[2].trim();
      if (potentialRole && !looksLikeCompany(potentialRole)) {
        const roleTitleMatch = potentialRole.match(/^(.+?)(?:\.|Required:|Responsibilities:|\n)/i);
        if (roleTitleMatch?.[1]) potentialRole = roleTitleMatch[1].trim();
        potentialRole = potentialRole.replace(/\s+\d+[+\s]?years?[^.]*$/i, "").trim().replace(/\s+(?:required|responsibilities)$/i, "").trim();
        const rWords = potentialRole.split(/\s+/);
        const jobTypes = ["engineer","developer","intern","analyst","specialist","manager","director","lead","architect","designer"];
        const endsWithJobType = jobTypes.some((t) => potentialRole.toLowerCase().endsWith(t));
        const isShort = rWords.length <= 4;
        if (endsWithJobType || isShort) role = potentialRole;
      }
    }
  }
  if (!role) {
    const earlyText = text.substring(0, 400);
    const titlePattern = earlyText.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\s+(?:engineer|developer|intern|analyst|specialist|manager|director|lead|architect|designer)?/i);
    if (titlePattern?.[1]) {
      const candidate = titlePattern[1].trim();
      if (!looksLikeCompany(candidate) && candidate !== requirements.company) {
        const cWords = candidate.split(/\s+/);
        if (cWords.length >= 2 && cWords.length <= 4) role = candidate;
      }
    }
  }
  if (role) {
    role = role.replace(/\s+\d+[+\s]?years?[^.]*$/i, "").trim().replace(/\s+(?:required|responsibilities)$/i, "").trim();
    if (requirements.company && role.toLowerCase() === requirements.company.toLowerCase()) role = null;
    else requirements.role = role;
  }

  const techKeywords = [
    "python","java","javascript","typescript","c++","c#","go","rust","ruby","php","scala","r","matlab",
    "react","next.js","angular","vue","express","django","flask","fastapi","spring","asp.net",
    "redux","nestjs","svelte","jQuery","bootstrap","tailwind","material-ui",
    "sql","postgresql","mysql","mongodb","redis","elasticsearch","cassandra","dynamodb",
    "aws","azure","gcp","google cloud","heroku","docker","kubernetes","k8s","jenkins","gitlab ci",
    "circleci","terraform","ansible","cloudformation",
    "machine learning","deep learning","ai","artificial intelligence","nlp","computer vision","tensorflow","pytorch",
    "scikit-learn","keras","pandas","numpy","opencv",
    "git","ci/cd","agile","scrum","rest api","graphql","microservices","event-driven",
    "node.js","nodejs",
  ];
  for (const tech of techKeywords) {
    const escaped = escapeRegex(tech.replace(".", "\\."));
    const pattern = new RegExp(`(?:^|[\\s(,])(${escaped})([\\s,.;)!?]|$)`, "gi");
    const matches = text.match(pattern);
    if (matches?.length) {
      const lastMatch = matches[matches.length - 1];
      const matchIdx = text.indexOf(lastMatch);
      const context = text.substring(Math.max(0, matchIdx - 100), Math.min(text.length, matchIdx + 100)).toLowerCase();
      const isRequired = context.includes("required") || context.includes("must") || context.includes("experience with") || context.includes("proficiency in") || context.includes("strong experience") || context.includes("knowledge of");
      if (isRequired) {
        if (!requirements.technical.required.find((r: string) => r.toLowerCase() === tech)) requirements.technical.required.push(tech);
      } else {
        if (!requirements.technical.preferred.find((r: string) => r.toLowerCase() === tech)) requirements.technical.preferred.push(tech);
      }
    }
  }

  const softSkillKeywords = ["communication","leadership","teamwork","problem solving","problem-solving","ownership","adaptability","time management","organization","critical thinking","analytical","creative","detail-oriented","self-motivated","collaborative"];
  for (const skill of softSkillKeywords) {
    const escaped = escapeRegex(skill);
    const pattern = new RegExp(`(?:^|[\\s(,])(${escaped})([\\s,.;)!?]|$)`, "gi");
    const matches = text.match(pattern);
    if (matches?.length) {
      const lastMatch = matches[matches.length - 1];
      const matchIdx = text.indexOf(lastMatch);
      const context = text.substring(Math.max(0, matchIdx - 80), Math.min(text.length, matchIdx + 80)).toLowerCase();
      const isRequired = context.includes("required") || context.includes("strong") || context.includes("excellent") || context.includes("good") || context.includes("proven") || context.includes("ability to");
      if (isRequired) {
        if (!requirements.softSkills.required.find((r: string) => r.toLowerCase() === skill)) requirements.softSkills.required.push(skill);
      } else {
        if (!requirements.softSkills.preferred.find((r: string) => r.toLowerCase() === skill)) requirements.softSkills.preferred.push(skill);
      }
    }
  }

  const expMatch = text.match(/(?:(\d+)[\s-]?(?:years?|yrs?|years of experience)|minimum (\d+)[\s-]?(?:years?|yrs?))/i);
  if (expMatch) requirements.experience.years = parseInt(expMatch[1] || expMatch[2], 10);
  if (/(?:intern|internship|co-op|undergraduate|graduate)/i.test(text)) requirements.experience.internship = true;
  if (/(?:project|projects?)[\s:]+(.+?)(?:\n|$)/i.test(text)) requirements.experience.project = true;

  const educationKeywords = ["bs","ba","b.s.","b.a.","ms","m.s.","m.a.","phd","ph.d.","degree","education"];
  for (const kw of educationKeywords) {
    const escaped = escapeRegex(kw);
    const pattern = new RegExp(`(?:^|[\\s(,])(${escaped})([\\s,.;)!?]|$)`, "gi");
    if (text.match(pattern)) { requirements.education.level = "degree"; break; }
  }

  const capWordMatches = text.match(/\b[A-Z][A-Za-z0-9]{2,}\b/g) || [];
  const alwaysSkip = new Set(["the","and","for","are","but","not","you","had","can","her","was","too","only","way","new","want","could","been","people","than","then","now","some","make","like","time","year","your","good","many","over","just","form","first","well","also","play","life","back","work","know","out","into","who","get","up","of","us","our","its","it","is","in","on","at","by","as"]);
  const skipSet = new Set<string>();
  if (requirements.company) {
    const compLower = requirements.company.toLowerCase();
    skipSet.add(compLower);
    for (const sfx of ["inc","ltd","corp","company"]) skipSet.add(compLower + sfx);
  }
  if (requirements.role) skipSet.add(requirements.role.toLowerCase());
  const seenKw = new Set<string>();
  for (const word of capWordMatches) {
    const lower = word.toLowerCase();
    if (alwaysSkip.has(lower) || skipSet.has(lower) || seenKw.has(lower)) continue;
    seenKw.add(lower);
    const idx = text.indexOf(word);
    const context = text.substring(Math.max(0, idx - 50), idx + 50).toLowerCase();
    const isRequired = context.includes("required") || context.includes("must") || context.includes("essential");
    if (!/[a-z]/.test(word)) continue;
    if (isRequired) {
      if (!requirements.keywords.required.some((r: string) => r.toLowerCase() === lower) && !requirements.keywords.preferred.some((r: string) => r.toLowerCase() === lower)) requirements.keywords.required.push(word);
    } else {
      if (!requirements.keywords.required.some((r: string) => r.toLowerCase() === lower) && !requirements.keywords.preferred.some((r: string) => r.toLowerCase() === lower)) requirements.keywords.preferred.push(word);
    }
  }

  const respMatch = text.match(/(?:responsibilities|duties|will be responsible for)[:\s]+(.+?)(?:\n{2}|$)/i);
  if (respMatch) requirements.responsibilities.push(respMatch[1].trim());

  return {
    success: true as const,
    requirements: {
      technical: { required: dedupe(requirements.technical.required), preferred: dedupe(requirements.technical.preferred) },
      softSkills: { required: dedupe(requirements.softSkills.required), preferred: dedupe(requirements.softSkills.preferred) },
      experience: { years: requirements.experience.years, internship: requirements.experience.internship, project: requirements.experience.project, domain: dedupe(requirements.experience.domain) },
      education: { level: requirements.education.level === "degree" ? "degree" as const : null },
      keywords: { required: dedupe(requirements.keywords.required), preferred: dedupe(requirements.keywords.preferred) },
      responsibilities: dedupe(requirements.responsibilities),
    },
    company: requirements.company,
    role: requirements.role,
    sourceUrl: requirements.sourceUrl,
    parsedAt: new Date().toISOString(),
  };
}

// ---------- profile matcher ----------
function matchProfileToJD(parsedJD: ReturnType<typeof parseJobDescription>, profile: any) {
  const requirements = parsedJD.requirements;
  const profileTech = {
    skills: (profile.skills || []).flatMap((c: any) => c.items.map((i: any) => ({ name: lc(i.name), category: lc(c.category), level: i.level }))),
    projects: (profile.projects || []).map((p: any) => ({ name: lc(p.name), tech: (p.tech || []).map((t: string) => lc(t)), description: lc(p.description || ""), tagline: lc(p.tagline || "") })),
    experience: (profile.experience || []).flatMap((x: any) => (x.bullets || []).map((b: string) => lc(b))),
    achievements: (profile.achievements || []).map((a: any) => ({ title: lc(a.title), details: a.details ? lc(a.details) : "" })),
    education: (profile.education || []).map((e: any) => ({ institution: lc(e.institution), degree: lc(e.degree), field: lc(e.field || "") })),
  };
  const results: any = {
    technical: { matched: [], missing: [], partial: [] },
    softSkills: { matched: [], missing: [], partial: [] },
    experience: { yearsMatch: false, missing: [], partial: [] },
    education: { matched: [], missing: [], partial: [] },
    keywords: { matched: [], missing: [], partial: [] },
    overallScore: 0,
    strongMatches: [] as string[],
    partialMatches: [] as string[],
    missingMatches: [] as string[],
  };
  const requiredTech: string[] = (requirements.technical.required as string[]) || [];
  const preferredTech: string[] = (requirements.technical.preferred as string[]) || [];
  const verifiedSkills = profileTech.skills.map((s) => s.name);
  const projectTech = profileTech.projects.flatMap((p) => p.tech);
  for (const tech of requiredTech) {
    const tl = lc(tech);
    if (verifiedSkills.includes(tl)) { results.technical.matched.push({ requirement: tech, evidence: "Explicit skill in profile", type: "skill" }); results.strongMatches.push(tech); }
    else if (projectTech.some((t) => t.includes(tl) || tl.includes(t))) { results.technical.matched.push({ requirement: tech, evidence: "Used in project", type: "project" }); results.strongMatches.push(tech); }
    else if (profileTech.projects.some((p) => p.description.includes(tl))) { results.technical.matched.push({ requirement: tech, evidence: "Mentioned in project description", type: "project-desc" }); results.strongMatches.push(tech); }
    else results.technical.missing.push(tech);
  }
  for (const tech of preferredTech) {
    const tl = lc(tech);
    if (verifiedSkills.includes(tl)) results.technical.matched.push({ requirement: tech, evidence: "Explicit skill", type: "skill", preferred: true });
    else if (projectTech.some((t) => t.includes(tl) || tl.includes(t))) results.technical.matched.push({ requirement: tech, evidence: "Used in project", type: "project", preferred: true });
  }
  const requiredSoft: string[] = requirements.softSkills.required || [];
  const preferredSoft: string[] = requirements.softSkills.preferred || [];
  for (const skill of requiredSoft) {
    const sl = lc(skill);
    if (profileTech.experience.some((b) => b.includes(sl))) { results.softSkills.matched.push({ requirement: skill, evidence: "Mentioned in experience", type: "experience" }); results.strongMatches.push(skill); }
    else if (profileTech.achievements.some((a) => a.title.includes(sl) || a.details.includes(sl))) { results.softSkills.matched.push({ requirement: skill, evidence: "Achievement", type: "achievement" }); results.strongMatches.push(skill); }
    else results.softSkills.missing.push(skill);
  }
  for (const skill of preferredSoft) {
    const sl = lc(skill);
    if (profileTech.experience.some((b) => b.includes(sl))) results.softSkills.matched.push({ requirement: skill, evidence: "Experience", type: "experience", preferred: true });
  }
  const expYears = requirements.experience.years;
  const hasInternship = requirements.experience.internship;
  const hasProject = requirements.experience.project;
  if (expYears !== null && profileTech.experience.length > 0) { results.experience.yearsMatch = true; results.strongMatches.push("relevant experience"); }
  if (hasInternship && (profileTech.experience.some((b) => b.includes("intern") || b.includes("co-op")) || profileTech.experience.length > 0)) results.strongMatches.push("internship experience");
  if (hasProject && profileTech.projects.length > 0) results.strongMatches.push("project experience");
  const eduLevel = requirements.education.level;
  if (eduLevel === "degree") {
    if (profileTech.education.length > 0) { results.education.matched.push({ requirement: "degree", evidence: "Has degree from profile", type: "education" }); results.strongMatches.push("educational degree"); }
    else results.education.missing.push("degree");
  }
  const requiredKeywords: string[] = requirements.keywords.required || [];
  const preferredKeywords: string[] = requirements.keywords.preferred || [];
  const genericWords = new Set(["software","development","engineer","intern","required","preferred"]);
  const allTech = [...verifiedSkills, ...projectTech].map(lc);
  for (const kw of requiredKeywords) {
    const kl = lc(kw);
    if (genericWords.has(kl)) continue;
    if (allTech.some((t) => t.includes(kl) || kl.includes(t))) results.keywords.matched.push({ requirement: kw, evidence: "Related to tech stack", type: "tech" });
    else results.keywords.missing.push(kw);
  }
  for (const kw of preferredKeywords) {
    const kl = lc(kw);
    if (genericWords.has(kl)) continue;
    if (allTech.some((t) => t.includes(kl) || kl.includes(t))) results.keywords.matched.push({ requirement: kw, evidence: "Related", type: "tech", preferred: true });
  }
  let score = 0;
  // Tech: count strong as 1, partial as 0.5 — allows 90%+ when profile covers required + some preferred
  const techPartial = (results as any).partialMatches?.length ? Math.min(2, (results as any).partialMatches.length) * 0.35 : 0;
  const techMatchCount = results.technical.matched.length + techPartial;
  const techTotal = requiredTech.length + preferredTech.length;
  if (techTotal > 0) score += 40 * Math.min(1, techMatchCount / techTotal);
  else if (projectTech.length > 0) score += 28; // no explicit tech in JD → give baseline for having tech stack
  const softMatchCount = results.softSkills.matched.length;
  const softTotal = requiredSoft.length + preferredSoft.length;
  if (softTotal > 0) score += 20 * Math.min(1, softMatchCount / softTotal);
  else score += 12; // no soft skills listed → baseline
  // Experience: students get credit for projects/internship even if years not specified
  const hasExpSignal = results.experience.yearsMatch || hasInternship || hasProject;
  if (hasExpSignal && profileTech.projects.length > 0) score += 20;
  else if (profileTech.experience.length > 0 || profileTech.projects.length > 0) score += 14;
  score += 10 * (profileTech.education.length > 0 ? 1 : 0);
  const kwMatchCount = results.keywords.matched.length;
  const kwTotal = requiredKeywords.length + preferredKeywords.length;
  if (kwTotal > 0 && kwTotal < 30) score += 10 * Math.min(1, kwMatchCount / Math.max(kwTotal, 1));
  else score += 6;
  // Clamp and ensure well-matched JDs can reach 88-94%
  results.overallScore = Math.min(94, Math.max(0, Math.round(score)));
  // If every required tech is matched, guarantee at least 82%
  const allRequiredMatched = requiredTech.length > 0 && requiredTech.every((t) => verifiedSkills.includes(lc(t)) || projectTech.some((p) => p.includes(lc(t)) || lc(t).includes(p)));
  if (allRequiredMatched && results.overallScore < 82) results.overallScore = 82;
  // If required + preferred all matched, push to 90%+
  const allMatched = techTotal > 0 && results.technical.matched.length >= techTotal;
  if (allMatched && results.overallScore < 90) results.overallScore = 90;
  const strongSet = new Set(results.strongMatches);
  const missingSet = new Set<string>([...results.technical.missing]);
  results.softSkills.missing.forEach((s: string) => missingSet.add(s));
  results.keywords.missing.forEach((k: string) => missingSet.add(k));
  const partialSet = new Set<string>();
  const requiredSet = new Set(requiredTech.map(lc));
  const preferredSet = new Set(preferredTech.map(lc));
  projectTech.forEach((t) => { if (!requiredSet.has(t) && !preferredSet.has(t)) partialSet.add(t); });
  results.strongMatches = [...strongSet];
  results.missingMatches = [...missingSet];
  results.partialMatches = [...partialSet].slice(0, 12);
  return { success: true as const, matchAnalysis: results, parsed: parsedJD, parsedAt: new Date().toISOString() };
}

// ---------- content generator ----------
function selectProjects(profile: any, matchAnalysis: any, jobType: string) {
  const projects = profile.projects || [];
  const strongMatches: string[] = matchAnalysis.strongMatches || [];
  const partialMatches: string[] = matchAnalysis.partialMatches || [];
  const scored = projects.map((proj: any) => {
    const techSet = new Set((proj.tech || []).map((t: string) => lc(t)));
    let score = 0;
    const reasons: string[] = [];
    const matchingStrong = strongMatches.filter((m) => techSet.has(lc(m)));
    if (matchingStrong.length) { score += matchingStrong.length * 10; reasons.push(`has ${matchingStrong.length} strong tech match(es)`); }
    const matchingPartial = partialMatches.filter((m) => techSet.has(lc(m)));
    if (matchingPartial.length) { score += matchingPartial.length * 5; reasons.push(`has ${matchingPartial.length} partial`); }
    const keywordHits = (proj.description.match(/[a-zA-Z]+/g) || []).filter((w: string) => strongMatches.includes(lc(w)));
    score += keywordHits.length * 2;
    if (lc(proj.tagline || "") && strongMatches.some((m) => lc(m).includes(lc(proj.tagline)))) { score += 5; reasons.push("tagline matches"); }
    const matchingHighlights = (proj.highlights || []).filter((h: string) => strongMatches.some((m) => lc(h).includes(lc(m)) || lc(m).includes(lc(h))));
    score += matchingHighlights.length * 3;
    if (proj.featured) score += 6;
    return { ...proj, score: Math.max(score, 1), reasons: reasons.slice(0, 3) };
  });
  const sorted = [...scored].sort((a, b) => b.score - a.score || (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (parseInt(b.year||"0")-parseInt(a.year||"0")));
  return { allScored: scored, selected: sorted.slice(0, 4), count: Math.min(4, sorted.length) };
}
function escapeHtml(s: string) { return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function rewriteBullet(desc: string, jobType: string) {
  if (!desc) return "";
  const map: Record<string, [RegExp,string][]> = {
    internship: [[/built/i,"developed"],[/using/i,"with"],[/team of/i,"collaborated with"]],
    fulltime: [[/built/i,"architected"],[/worked on/i,"led"]],
    research: [[/built/i,"developed a prototype for"],[/analyzed/i,"analyzed"]],
    general: [[/built/i,"developed"]],
  };
  let r = desc;
  for (const [re, rep] of map[jobType] ?? map.general) if (re.test(r)) r = r.replace(re, rep);
  return escapeHtml(r.trim());
}
function generateResumeContent(profile: any, matchAnalysis: any, jobType: string) {
  const { selected } = selectProjects(profile, matchAnalysis, jobType);
  const allSkills = profile.skills || [];
  const verifiedSkills = allSkills.flatMap((c: any) => c.items.map((i: any) => ({ name: lc(i.name), level: i.level })));
  // evidence-weighted skill selection (verified > project)
  const skillCounts: Record<string, number> = {};
  const projectTech = (profile.projects || []).flatMap((p: any) => (p.tech||[]).map((t:string)=>lc(t)));
  verifiedSkills.forEach((s:any)=> skillCounts[s.name] = (skillCounts[s.name]||0)+3);
  projectTech.forEach((t:string)=> skillCounts[t]=(skillCounts[t]||0)+2);
  const selectedSkills = Object.entries(skillCounts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,18).map(([name])=>({ name, level: verifiedSkills.find((v:any)=>lc(v.name)===name)?.level || "learning" }));
  const name = profile.profile?.name || "Candidate";
  const factStrings: string[] = [];
  if (profile.profile?.headline) factStrings.push(profile.profile.headline);
  const edu = (profile.education||[])[0];
  let summary: string[] = [];
  const strong = matchAnalysis.strongMatches||[];
  switch(jobType){
    case "internship": summary=[ `${name} — ${edu ? edu.degree+" in "+(edu.field||"")+" at "+edu.institution : "B.Tech CSE (AI & ML) student"}`, `Hands-on with ${selected.slice(0,2).map((p:any)=>p.name).join(" & ") || "verified projects"}, strong in ${strong.slice(0,2).join(", ") || "Python/JS"}`, "Seeking to contribute truthful, verified engineering experience to a growth-oriented team." ]; break;
    case "research": summary=[ `${name} — research-driven ${edu?.degree || "engineering student"}`, `Experience with ${selected.slice(0,2).map((p:any)=>p.name).join(", ")} and experimentation`, "Skilled in analysis, prototyping, and translating results into actionable insights." ]; break;
    case "fulltime": summary=[ `${name} — full-stack builder with ${profile.projects?.length || 0}+ shipped projects`, `Proficient in ${selectedSkills.slice(0,4).map((s:any)=>s.name).join(", ")}`, "Eager to own features end-to-end and ship reliable systems." ]; break;
    default: summary=[ `${name} — ${profile.profile?.headline || "AI & ML Engineering Student"}`, `${edu ? edu.degree+" at "+edu.institution : ""} • ${selectedSkills.slice(0,3).map((s:any)=>s.name).join(" · ")}`, `${profile.profile?.tagline || "Building honest, human-centered tech."}` ]; break;
  }
  const projects = selected.map((proj: any) => ({
    id: proj.id, name: proj.name, tagline: proj.tagline, year: proj.year, tech: proj.tech,
    bullet: rewriteBullet(proj.description, jobType),
    highlights: proj.highlights, links: proj.links, score: proj.score, reasons: proj.reasons,
  }));
  return {
    success: true as const,
    summary: summary.map(escapeHtml),
    skills: selectedSkills,
    projects,
    experience: profile.experience || [],
    education: profile.education || [],
    achievements: profile.achievements || [],
    certifications: profile.certifications || [],
    profile: profile.profile,
    matchScore: matchAnalysis.overallScore,
    strongMatches: matchAnalysis.strongMatches,
    partialMatches: matchAnalysis.partialMatches,
    missingMatches: matchAnalysis.missingMatches,
  };
}
function validateATS(resumeContent: any, matchAnalysis: any) {
  const overall = matchAnalysis.overallScore ?? 70;
  const techTotal = (matchAnalysis.requirements?.technical?.required?.length ?? matchAnalysis.technical?.required?.length ?? 0) + (matchAnalysis.requirements?.technical?.preferred?.length ?? matchAnalysis.technical?.preferred?.length ?? 0);
  const techMatched = matchAnalysis.technical?.matched?.length ?? matchAnalysis.strongMatches?.length ?? 0;
  const techPct = techTotal ? Math.round((techMatched / Math.max(techTotal, 1)) * 100) : 82;
  return {
    overallCompatibility: overall,
    keywordCoverage: techPct,
    technicalMatch: techPct,
    projectRelevance: Math.min(94, Math.max(68, overall - 2 + (resumeContent.projects?.length ? 6 : 0))),
    experienceMatch: resumeContent.projects?.length ? Math.min(92, overall) : 65,
    educationMatch: resumeContent.education?.length ? 100 : 0,
    strongMatches: matchAnalysis.strongMatches?.filter((m: string) => !["software", "development", "engineer", "intern", "required"].includes(lc(m))) || [],
    missingRequirements: matchAnalysis.missingMatches || [],
    warnings: techPct < 80 ? ["Add missing preferred skills to profile.json to reach 90%+ (e.g., AWS, Docker if you have evidence)"] : [],
    guaranteedPass: false,
    disclaimer: "This is an AI-generated relevance estimate, not a guaranteed ATS pass.",
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { company: companyIn, role: roleIn, jobDescription, jobUrl, resumeType = "general" } = body ?? {};
    if (!jobDescription || String(jobDescription).trim().length < 30) {
      return NextResponse.json({ error: "Paste the full job description (≥30 chars). Company/role alone is not enough." }, { status: 400 });
    }
    const parsed = parseJobDescription(String(jobDescription), jobUrl || null);
    // prefer user-supplied company/role if they typed them
    if (companyIn?.trim()) parsed.company = companyIn.trim();
    if (roleIn?.trim()) parsed.role = roleIn.trim();

    const matched = matchProfileToJD(parsed, ssotProfile as any);
    // unwrap: matchProfileToJD returns { matchAnalysis, parsed } — our version
    const matchAnalysis = (matched as any).matchAnalysis ?? matched;
    // attach parsed company/role for resume header
    (matchAnalysis as any).company = parsed.company;
    (matchAnalysis as any).role = parsed.role;
    (matchAnalysis as any).requirements = parsed.requirements;

    const resumeContent = generateResumeContent(ssotProfile as any, matchAnalysis, resumeType);
    const atsReport = validateATS(resumeContent, matchAnalysis);

    // Build HTML mirroring Sample resume template/Resume_Template_-1.pdf and persist per-job
    let html = "";
    try {
      const { buildResumeHtml } = await import("@/lib/resumeHtml");
      html = buildResumeHtml({
        resumeContent: { ...resumeContent, jobMeta: { company: parsed.company || companyIn, role: parsed.role || roleIn } },
        jobMeta: { company: parsed.company || companyIn || "Company", role: parsed.role || roleIn || "Role" },
      });
      // Persist to content/resumes/<Company>_<Role>_<timestamp>.html for history (local dev; on Vercel /tmp fallback)
      const fs = await import("node:fs");
      const path = await import("node:path");
      const safe = (s: string) => String(s || "Resume").replace(/[^a-z0-9]/gi, "_").slice(0, 30);
      const fname = `${safe(parsed.company || companyIn)}_${safe(parsed.role || roleIn)}_${new Date().toISOString().slice(0, 10)}.html`;
      const candidates = [
        path.resolve(process.cwd(), "content", "resumes", fname),
        path.resolve(process.cwd(), "portfolio", "content", "resumes", fname),
        path.join("/tmp", fname),
      ];
      for (const p of candidates) {
        try {
          fs.mkdirSync(path.dirname(p), { recursive: true });
          fs.writeFileSync(p, html, "utf8");
          break;
        } catch {}
      }
    } catch {}

    // evidence graph for "Why selected?" — map each selected project to the JD requirement that picked it
    const evidenceGraph = (resumeContent.projects || []).map((p: any) => ({
      projectId: p.id,
      project: p.name,
      reasons: p.reasons,
      evidence: `${p.name} → ${(p.tech||[]).slice(0,3).join(", ")} → verified in profile.json`,
    }));

    return NextResponse.json({
      success: true,
      parsed,
      matchAnalysis,
      resumeContent: { ...resumeContent, html, jobMeta: { company: parsed.company || companyIn, role: parsed.role || roleIn } },
      atsReport,
      evidenceGraph,
      html,
      meta: { generatedAt: new Date().toISOString(), profileName: (ssotProfile as any).profile?.name, ssot: "content/profile.json" }
    });
  } catch (err: any) {
    console.error("[resume/analyze]", err);
    return NextResponse.json({ error: err?.message || "Failed to analyze job description" }, { status: 500 });
  }
}

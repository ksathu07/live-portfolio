/**
 * Profile Matcher Engine
 * Maps job description requirements to the user's verified profile.json evidence.
 * Input: parsed JD requirements + profile data from profile.json
 * Output: match analysis with Strong/Partial/Missing lists + relevance score
 *
 * Safety: Never invents evidence. Only uses verified data from profile.json.
 * Unknown/unspecified facts are marked accordingly.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

/* helpers */

function lc(s) {
  return String(s || '').toLowerCase().trim()
}

function includesAny(text, patterns) {
  const lower = lc(text)
  return patterns.some(p => lc(p).some(pat => lower.includes(pat)))
}

/* core matching */

export function matchProfileToJD(parsedJD, profile) {
  const requirements = parsedJD.requirements

  // Build evidence lookup from profile
  const profileTech = {
    skills: (profile.skills || []).flatMap((c) => c.items.map((i) => ({
      name: lc(i.name),
      category: lc(c.category),
      level: i.level,
    }))),
    projects: (profile.projects || []).map((p) => ({
      name: lc(p.name),
      tech: (p.tech || []).map(t => lc(t)),
      description: lc(p.description || ''),
      tagline: lc(p.tagline || ''),
    })),
    experience: (profile.experience || []).flatMap((x) =>
      (x.bullets || []).map(b => lc(b))
    ),
    achievements: (profile.achievements || []).map((a) => {
      const details = a.details ? lc(a.details) : ''
      const title = lc(a.title)
      return { title, details }
    }),
    education: (profile.education || []).map((e) => {
      const details = e.details ? lc(e.details.join(' ')) : ''
      return {
        institution: lc(e.institution),
        degree: lc(e.degree),
        field: lc(e.field || ''),
      }
    }),
  }

  const results = {
    technical: { matched: [], missing: [], partial: [] },
    softSkills: { matched: [], missing: [], partial: [] },
    experience: { yearsMatch: false, missing: [], partial: [] },
    education: { matched: [], missing: [], partial: [] },
    keywords: { matched: [], missing: [], partial: [] },
    overallScore: 0,
    strongMatches: [],
    partialMatches: [],
    missingMatches: [],
  }

  // --- Technical skills matching ---
  const requiredTech = requirements.technical.required || []
  const preferredTech = requirements.technical.preferred || []

  const verifiedSkills = profileTech.skills.map(s => s.name)
  const projectTech = profileTech.projects.flatMap(p => p.tech)

  for (const tech of requiredTech) {
    const techLower = lc(tech)
    if (verifiedSkills.includes(techLower)) {
      results.technical.matched.push({ requirement: tech, evidence: 'Explicit skill in profile', type: 'skill' })
      results.strongMatches.push(tech)
    } else if (projectTech.some(t => t.includes(techLower) || techLower.includes(t))) {
      results.technical.matched.push({ requirement: tech, evidence: 'Used in project', type: 'project' })
      results.strongMatches.push(tech)
    } else if (profileTech.projects.some(p => p.description.includes(techLower))) {
      results.technical.matched.push({ requirement: tech, evidence: 'Mentioned in project description', type: 'project-desc' })
      results.strongMatches.push(tech)
    } else {
      results.technical.missing.push(tech)
    }
  }

  for (const tech of preferredTech) {
    const techLower = lc(tech)
    if (verifiedSkills.includes(techLower)) {
      results.technical.matched.push({ requirement: tech, evidence: 'Explicit skill in profile', type: 'skill', preferred: true })
    } else if (projectTech.some(t => t.includes(techLower) || techLower.includes(t))) {
      results.technical.matched.push({ requirement: tech, evidence: 'Used in project', type: 'project', preferred: true })
    }
  }

  // --- Soft skills matching ---
  const requiredSoft = requirements.softSkills.required || []
  const preferredSoft = requirements.softSkills.preferred || []

  for (const skill of requiredSoft) {
    const skillLower = lc(skill)
    if (profileTech.experience.some(b => b.includes(skillLower))) {
      results.softSkills.matched.push({ requirement: skill, evidence: 'Mentioned in experience', type: 'experience' })
      results.strongMatches.push(skill)
    } else if (profileTech.achievements.some(a => a.title.includes(skillLower) || a.details.includes(skillLower))) {
      results.softSkills.matched.push({ requirement: skill, evidence: 'Mentioned in achievement', type: 'achievement' })
      results.strongMatches.push(skill)
    } else {
      results.softSkills.missing.push(skill)
    }
  }

  for (const skill of preferredSoft) {
    const skillLower = lc(skill)
    if (profileTech.experience.some(b => b.includes(skillLower))) {
      results.softSkills.matched.push({ requirement: skill, evidence: 'Mentioned in experience', type: 'experience', preferred: true })
    }
  }

  // --- Experience matching ---
  const expYears = requirements.experience.years
  const hasInternship = requirements.experience.internship
  const hasProject = requirements.experience.project

  if (expYears !== null) {
    if (profileTech.experience.length > 0) {
      results.experience.yearsMatch = true
      results.strongMatches.push('relevant experience')
    }
  }

  if (hasInternship) {
    const hasInternExp = profileTech.experience.some(b =>
      b.includes('intern') || b.includes('co-op') || b.includes('placement')
    )
    if (hasInternExp || profileTech.experience.length > 0) {
      results.strongMatches.push('internship experience')
    }
  }

  if (hasProject) {
    if (profileTech.projects.length > 0) {
      results.strongMatches.push('project experience')
    }
  }

  // --- Education matching ---
  const eduLevel = requirements.education.level

  if (eduLevel === 'degree') {
    if (profileTech.education.length > 0) {
      results.education.matched.push({ requirement: 'degree', evidence: 'Has degree from profile', type: 'education' })
      results.strongMatches.push('educational degree')
    } else {
      results.education.missing.push('degree')
    }
  }

  // --- Keywords matching ---
  const requiredKeywords = requirements.keywords.required || []
  const preferredKeywords = requirements.keywords.preferred || []

  const genericWords = new Set(['software', 'development', 'engineer', 'intern', 'required', 'preferred'])
  const allTech = [...verifiedSkills, ...projectTech].map(lc)

  for (const kw of requiredKeywords) {
    const kwLower = lc(kw)
    if (genericWords.has(kwLower)) continue

    if (allTech.some(t => t.includes(kwLower) || kwLower.includes(t))) {
      results.keywords.matched.push({ requirement: kw, evidence: 'Related to tech stack', type: 'tech' })
    } else {
      results.keywords.missing.push(kw)
    }
  }

  for (const kw of preferredKeywords) {
    const kwLower = lc(kw)
    if (genericWords.has(kwLower)) continue
    if (allTech.some(t => t.includes(kwLower) || kwLower.includes(t))) {
      results.keywords.matched.push({ requirement: kw, evidence: 'Related to tech stack', type: 'tech', preferred: true })
    }
  }

  // --- Calculate overall relevance score ---

  let score = 0

  // Technical match weight (40%)
  const techMatchCount = results.technical.matched.length
  const techTotal = requiredTech.length + preferredTech.length
  if (techTotal > 0) {
    score += 40 * (techMatchCount / techTotal)
  }

  // Soft skills match weight (20%)
  const softMatchCount = results.softSkills.matched.length
  const softTotal = requiredSoft.length + preferredSoft.length
  if (softTotal > 0) {
    score += 20 * (softMatchCount / softTotal)
  }

  // Experience match weight (20%)
  const expFilled = results.experience.yearsMatch ? 1 : 0
  score += 20 * expFilled

  // Education match weight (10%)
  const eduFilled = profileTech.education.length > 0 ? 1 : 0
  score += 10 * eduFilled

  // Keywords match weight (10%)
  const kwMatchCount = results.keywords.matched.length
  const kwTotal = requiredKeywords.length + preferredKeywords.length
  if (kwTotal > 0 && kwTotal < 30) {
    score += 10 * (kwMatchCount / kwTotal)
  }

  results.overallScore = Math.round(score)

  // --- Categorize matches ---

  // Strong: items explicitly matched with evidence
  const strongSet = new Set(results.strongMatches)
  // Missing: items with no evidence
  const missingSet = new Set(results.technical.missing)
  // Add soft skills missing
  results.softSkills.missing.forEach(s => missingSet.add(s))
  // Add keywords missing
  results.keywords.missing.forEach(k => missingSet.add(k))
  // Partial: items that have some presence but not strong match
  const partialSet = new Set()

  // Tech that appears in project tech but not in required/preferred exact match
  const requiredSet = new Set(requiredTech.map(lc))
  const preferredSet = new Set(preferredTech.map(lc))
  projectTech.forEach(t => {
    if (!requiredSet.has(t) && !preferredSet.has(t)) {
      partialSet.add(t)
    }
  })
  // Soft skills that are mentioned but not required
  results.softSkills.matched.forEach(s => {
    if (!strongSet.has(s) && !missingSet.has(s)) {
      partialSet.add(s)
    }
  })
  // Keywords that are preferred but not required
  results.keywords.matched.filter(k => {
    const kwLower = lc(k.requirement)
    if (preferredSet.has(kwLower) && !requiredSet.has(kwLower)) {
      partialSet.add(k.requirement)
    }
  })

  results.strongMatches = [...strongSet]
  results.missingMatches = [...missingSet]
  results.partialMatches = [...partialSet]

  return {
    success: true,
    matchAnalysis: results,
    parsedAt: new Date().toISOString(),
  }
}

/* save to file */

export function saveMatch(result, outputPath) {
  mkdirSync(dirname(outputPath), { recursive: true })
  writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8')
  console.log('[profile-matcher] Saved match analysis to ' + outputPath)
}

/* CLI entry point */

const jdFile = process.argv[2]
const profilePath = process.argv[3]

if (jdFile && profilePath) {
  try {
    const jdText = readFileSync(jdFile, 'utf8')
    const { parseJobDescription } = await import('./jd-parser.mjs')
    const parsedJD = parseJobDescription(jdText)
    const profile = JSON.parse(readFileSync(profilePath, 'utf8'))

    const result = matchProfileToJD(parsedJD, profile)
    console.log(JSON.stringify(result, null, 2))

    const savePath = join(dirname(profilePath), '..', 'content', 'proposed', 'match-analysis.json')
    const fs = await import('node:fs')
    fs.writeFileSync(savePath, JSON.stringify(result, null, 2), 'utf8')
    console.log('[profile-matcher] Saved to ' + savePath)
  } catch (err) {
    console.error('Error: ' + err.message)
    process.exit(1)
  }
}
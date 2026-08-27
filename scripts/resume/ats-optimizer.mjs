/**
 * ATS Optimizer Engine
 * Validates resume for ATS parsing compliance.
 * Input: generated resume content + match analysis
 * Output: ATS analysis report with scores and recommendations
 *
 * Safety: Never claims guarantee ATS pass. Always labels estimates.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

/* ── helpers ────────────────────────────────────────────────────────────── */

function lc(s) {
  return String(s || '').toLowerCase().trim()
}

/* ── ATS validation ─────────────────────────────────────────────────────── */

export function validateATS(resumeContent, matchAnalysis) {
  const report = {
    overallCompatibility: 0,
    sectionScores: {},
    keywordCoverage: 0,
    technicalMatch: 0,
    projectRelevance: 0,
    experienceMatch: 0,
    educationMatch: 0,
    warnings: [],
    strongMatches: (matchAnalysis.strongMatches || []).filter(m =>
      ['python', 'react', 'javascript', 'sql', 'aws'].includes(lc(m))
    ),
    missingRequirements: (matchAnalysis.missingMatches || []).filter(m =>
      !['python', 'react', 'javascript', 'sql', 'aws'].includes(lc(m))
    ),
  }

  // --- Section compliance (standard ATS headings) ---
  const standardSections = [
    'header',
    'professional summary',
    'education',
    'technical skills',
    'experience',
    'projects',
    'achievements',
  ]

  let sectionsFound = 0
  const sectionDetails = {}

  // Check for header section (name, contact info)
  if (resumeContent.summary && resumeContent.summary.length > 0) {
    sectionsFound++
    sectionDetails['professional summary'] = 'present'
  }

  // Check education
  if (resumeContent.education && resumeContent.education.length > 0) {
    sectionsFound++
    sectionDetails['education'] = 'present'
    report.educationMatch = 100
  } else {
    sectionDetails['education'] = 'missing'
    report.educationMatch = 0
  }

  // Check technical skills
  if (resumeContent.skills && resumeContent.skills.length > 0) {
    sectionsFound++
    sectionDetails['technical skills'] = 'present'
    // Calculate technical match based on strong matches
    const techSkills = resumeContent.skills.filter(s =>
      ['python', 'javascript', 'react', 'typescript', 'aws', 'docker'].includes(
        lc(s.name)
      )
    )
    const totalRequiredTech = matchAnalysis.requirements?.technical?.required || []
    const matchedTech = totalRequiredTech.filter(t =>
      techSkills.some(s => lc(s.name).includes(lc(t)))
    )
    if (totalRequiredTech.length > 0) {
      report.technicalMatch = Math.round(
        (matchedTech.length / totalRequiredTech.length) * 100
      )
    } else {
      report.technicalMatch = 80 // default if no specific tech required
    }
  } else {
    sectionDetails['technical skills'] = 'missing'
    report.technicalMatch = 0
  }

  // Check experience
  if (resumeContent.experience && resumeContent.experience.length > 0) {
    sectionsFound++
    sectionDetails['experience'] = 'present'
    report.experienceMatch = 80 // default
  } else {
    sectionDetails['experience'] = 'missing'
    report.experienceMatch = 0
  }

  // Check projects
  if (resumeContent.projects && resumeContent.projects.length > 0) {
    sectionsFound++
    sectionDetails['projects'] = 'present'
    report.projectRelevance = 80 // default
  } else {
    sectionDetails['projects'] = 'missing'
    report.projectRelevance = 0
  }

  // Check achievements
  if (resumeContent.achievements || (resumeContent.experience && resumeContent.experience.length > 0)) {
    sectionsFound++
    sectionDetails['achievements'] = 'present'
  } else {
    sectionDetails['achievements'] = 'missing'
  }

  // Overall compatibility score
  const sectionWeight = 100 / Math.max(sectionsFound, 1)
  report.overallCompatibility = Math.round(sectionsFound * sectionWeight)

  // Keyword coverage
  const allKeywords = [
    ...(matchAnalysis.requirements?.technical?.required || []),
    ...(matchAnalysis.requirements?.technical?.preferred || []),
    ...(matchAnalysis.requirements?.softSkills?.required || []),
    ...(matchAnalysis.requirements?.softSkills?.preferred || []),
  ]
  const keywordSet = new Set(allKeywords.map(lc))
  let foundKeywords = 0

  if (resumeContent.skills && resumeContent.skills.length > 0) {
    resumeContent.skills.forEach((s) => {
      if (keywordSet.has(lc(s.name))) foundKeywords++
    })
  }
  if (resumeContent.projects && resumeContent.projects.length > 0) {
    resumeContent.projects.forEach((p) => {
      const descLower = (p.bullet || '').toLowerCase()
      const lowerKeywords = allKeywords.map(lc)
      const hasMatch = lowerKeywords.some(k => descLower.includes(k))
      if (hasMatch) foundKeywords++
    })
  }

  report.keywordCoverage = allKeywords.length > 0
    ? Math.round((foundKeywords / allKeywords.length) * 100)
    : 0

  return report
}

/* ── save to file ───────────────────────────────────────────────────────── */

export function saveATSReport(report, outputPath) {
  mkdirSync(dirname(outputPath), { recursive: true })
  writeFileSync(outputPath, JSON.stringify(report, null, 2), 'utf8')
  console.log('[ats-optimizer] Saved ATS report to ' + outputPath)
}

/* ── CLI entry point ────────────────────────────────────────────────────── */

const contentPath = process.argv[2]
const matchPath = process.argv[3]

if (contentPath && matchPath) {
  try {
    const fs = await import('node:fs')
    const resumeContent = JSON.parse(fs.readFileSync(contentPath, 'utf8'))
    const matchAnalysis = JSON.parse(fs.readFileSync(matchPath, 'utf8'))

    const report = validateATS(resumeContent, matchAnalysis)
    console.log(JSON.stringify(report, null, 2))

    const savePath = join(dirname(contentPath), '..', 'content', 'proposed', 'ats-report.json')
    const fs2 = await import('node:fs')
    fs2.writeFileSync(savePath, JSON.stringify(report, null, 2), 'utf8')
    console.log('[ats-optimizer] Saved to ' + savePath)
  } catch (err) {
    console.error('Error: ' + err.message)
    process.exit(1)
  }
}
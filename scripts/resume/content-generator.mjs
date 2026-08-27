/** Content Generation Engine */

/* helpers */
export function lc(s) { return String(s || '').toLowerCase().trim() }
export function escapeHtml(s) {
  const str = String(s || '')
  return str.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>').replace(/"/g, '"')
}

/* project selector */
export function selectProjects(profile, matchAnalysis, jobType) {
  const projects = profile.projects || []
  const strongMatches = matchAnalysis.strongMatches || []
  const partialMatches = matchAnalysis.partialMatches || []
  const missingMatches = matchAnalysis.missingMatches || []

  const jobTypePreferences = {
    internship: ['keywords.match', 'internship experience', 'project experience', 'soft skills'],
    fulltime: ['relevant experience', 'project experience', 'technical skills'],
    research: ['education', 'research projects', 'achievements'],
    general: [],
  }

  const preferences = jobTypePreferences[jobType] || []
  const scoredProjects = []

  projects.forEach((proj, idx) => {
    const techSet = new Set((proj.tech || []).map(lc))
    const desc = lc(proj.description || '')
    const tagline = lc(proj.tagline || '')

    let score = 0
    const reasons = []

    const hasStrongTech = strongMatches.some(m => techSet.has(lc(m)))

    const matchingStrong = strongMatches.filter(m => techSet.has(lc(m)))
    if (matchingStrong.length > 0) {
      score += matchingStrong.length * 10
      reasons.push('has ' + matchingStrong.length + ' strong tech match(es)')
    }

    const matchingPartial = partialMatches.filter(m => techSet.has(lc(m)))
    if (matchingPartial.length > 0) {
      score += matchingPartial.length * 5
      reasons.push('has ' + matchingPartial.length + ' partial tech match(es)')
    }

    const keywordHits = (proj.description.match(/[a-zA-Z]+/g) || []).filter(
      w => strongMatches.includes(lc(w))
    )
    score += keywordHits.length * 2

    if (tagline && strongMatches.some(m => lc(m).includes(lc(tagline)))) {
      score += 5
      reasons.push('tagline matches strong skill')
    }

    const matchingHighlights = (proj.highlights || []).filter(h =>
      strongMatches.some(m => lc(h).includes(lc(m)) || lc(m).includes(lc(h)))
    )
    score += matchingHighlights.length * 3

    scoredProjects.push({
      id: proj.id,
      name: proj.name,
      score: Math.max(score, 1),
      reasons: reasons.slice(0, 3),
      tech: proj.tech,
      year: proj.year,
      status: proj.status,
      featured: proj.featured,
    })
  })

  const sorted = scoredProjects.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (b.featured !== a.featured) return b.featured ? -1 : 1
    if (b.year !== a.year) return (b.year || '0').localeCompare(a.year || '0')
    return 0
  })

  const selected = sorted.slice(0, 5)

  return {
    allScored: scoredProjects,
    selected,
    count: selected.length,
  }
}

/* skill selector */
export function selectSkills(profile, matchAnalysis) {
  const allSkills = profile.skills || []
  const verifiedSkills = (allSkills.flatMap((c) => c.items.map((i) => ({
    name: lc(i.name),
    category: lc(c.category),
    level: i.level,
    source: 'explicit',
  }))) || []

  const projectSkills = (profile.projects || []).flatMap((p) => {
    const tech = (p.tech || []).map(t => ({ name: lc(t), source: 'project' }))
    const descWords = (p.description || '').split(/\s+/).filter(w => w.length > 3)
    return [...tech, ...descWords.map(w => ({ name: lc(w), source: 'project-desc' }))]
  })

  const experienceSkills = (profile.experience || []).flatMap((x) => {
    const bullets = x.bullets || []
    return bullets.map(b => {
      const words = b.split(/\s+/).filter(w => w.length > 3)
      return words.map(w => ({ name: lc(w), source: 'experience' }))
    })
  })

  const skillCounts = {}

  verifiedSkills.forEach((s) => {
    skillCounts[s.name] = (skillCounts[s.name] || 0) + 3
  })

  projectSkills.forEach((s) => {
    skillCounts[s.name] = (skillCounts[s.name] || 0) + 2
  })

  experienceSkills.forEach((s) => {
    s.name.forEach(name => {
      skillCounts[name] = (skillCounts[name] || 0) + 1
    })
  })

  const selectedSkills = Object.entries(skillCounts)
    .map(([name, weight]) => ({ name, weight }))
    .sort((a, b) => {
      if (b.weight !== a.weight) return b.weight - a.weight
      return a.name.localeCompare(b.name)
    })
    .slice(0, 20)
    .map((s) => ({
      name: s.name,
      level: verifiedSkills.find(v => lc(v.name) === s.name)?.level || 'learning',
    }))

  return selectedSkills
}

/* adaptive summary */
export function generateAdaptiveSummary(profile, matchAnalysis, jobType) {
  const name = profile.profile?.name || 'Sathursan Kamalanathan'
  const headline = profile.profile?.headline || 'AI & ML Engineering Student'
  const about = profile.profile?.about || []
  const strongMatches = matchAnalysis.strongMatches || []
  const education = profile.education || []
  const projects = profile.projects || []
  const experience = profile.experience || []

  const factStrings = []

  if (headline) { factStrings.push(headline) }

  const achievements = (profile.achievements || []).slice(0, 2).map((a) => {
    const detail = a.details ? ' - ' + a.details : ''
    return a.title + detail
  })
  if (achievements.length > 0) { factStrings.push('Achievements: ' + achievements.join('; ')) }

  const keyProjects = projects.slice(0, 2).map((p) => p.name)
  if (keyProjects.length > 0) { factStrings.push('Projects: ' + keyProjects.join(', ')) }

  const edu = education[0]
  if (edu) {
    factStrings.push(
      edu.degree + ' in ' + (edu.field || '') + ' at ' + edu.institution
    )
  }

  let summaryLines = []

  switch (jobType) {
    case 'internship': {
      const eduPart = factStrings.find(f => f.includes('degree')) || ''
      const projPart = factStrings.find(f => f.includes('Projects:')) || ''
      summaryLines = [
        name + ' is ' + (eduPart ? eduPart.replace(' at ', ' at ') : 'an engineering student'),
        'with hands-on experience in ' + (projPart ? projPart.replace('Projects:', '') : 'relevant projects'),
        'seeking to contribute strong ' + (strongMatches.includes('python') ? 'Python' : 'technical') + ' skills to a growth-oriented role.',
      ]
      break
    }
    case 'fulltime': {
      const expPart = factStrings.find(f => f.includes('relevant experience')) || ''
      const skillPart = factStrings.find(f => /Python|JavaScript/.test(lc(f))) || ''
      summaryLines = [
        name + ' is a ' + (skillPart ? 'full-stack builder' : 'engineering student') + ' with',
        (expPart ? expPart : 'internship and project experience') + ',',
        'proficient in ' + (skillPart ? skillPart : 'multiple technologies') + ' and eager to contribute to team success.',
      ]
      break
    }
    case 'research': {
      const eduDetail = factStrings.find(f => f.includes('degree')) || ''
      const achPart = factStrings.find(f => f.includes('Achievements:')) || ''
      summaryLines = [
        name + ' is a research-driven ' + (eduDetail ? eduDetail.split(' at ')[0] : 'engineering student'),
        'with experience in ' + (achPart ? achPart.replace('Achievements: ', '') : 'technical projects'),
        'skilled in analysis, experimentation, and translating results into actionable insights.',
      ]
      break
    }
    case 'general':
    default: {
      const eduFact = factStrings.find(f => f.includes('degree')) || ''
      const skillFact = factStrings.find(f => /Python|JavaScript|React|TypeScript/.test(lc(f))) || ''
      summaryLines = [
        name + ' is ' + (eduFact ? 'an engineering student' : 'a technology enthusiast'),
        'with skills in ' + (skillFact ? skillFact.replace('Achievements: ', '').replace('Projects: ', '') : 'various technologies'),
        'who has completed ' + (eduFact ? eduFact.split(' at ')[1] || '' : 'several projects') + ' and seeks to build meaningful technology.',
      ]
      break
    }
  }

  while (summaryLines.length < 3) { summaryLines.push('') }
  summaryLines = summaryLines.slice(0, 3)

  return summaryLines.map(l => escapeHtml(l.trim())).filter(l => l.length > 0)
}

/* bullet rewriter */
export function rewriteProjectBullet(description, targetJobType, strongMatches) {
  const desc = String(description || '')
  if (desc.length === 0) return ''

  const emphasisPatterns = {
    internship: [
      [/built/i, 'developed'],
      [/using/i, 'with'],
      [/team of/i, 'collaborated with'],
    ],
    fulltime: [
      [/built/i, 'architected'],
      [/using/i, 'using'],
      [/worked on/i, 'led'],
    ],
    research: [
      [/built/i, 'developed a prototype for'],
      [/analyzed/i, 'analyzed'],
      [/results in/i, 'produced'],
    ],
    general: [
      [/built/i, 'developed'],
      [/using/i, 'with'],
    ],
  }

  const patterns = emphasisPatterns[targetJobType] || emphasisPatterns.general
  let result = desc

  for (const [pattern, replacement] of patterns) {
    if (pattern.test(result)) {
      result = result.replace(pattern, replacement)
    }
  }

  return escapeHtml(result.trim())
}

/* content generator */
export function generateResumeContent(profile, matchAnalysis, jobType) {
  const selectedProjects = selectProjects(profile, matchAnalysis, jobType)
  const selectedSkills = selectSkills(profile, matchAnalysis)
  const adaptiveSummary = generateAdaptiveSummary(profile, matchAnalysis, jobType)

  const projectSummaries = (selectedProjects.selected || []).map((proj) => {
    const bullet = rewriteProjectBullet(
      proj.description || '',
      jobType,
      matchAnalysis.strongMatches || []
    )

    return {
      id: proj.id,
      name: proj.name,
      tagline: proj.tagline,
      year: proj.year,
      tech: proj.tech,
      bullet: bullet,
      highlights: proj.highlights,
      links: proj.links,
    }
  })

  const formattedSkills = selectedSkills.map((s) => ({
    name: s.name,
    level: s.level,
  }))

  const formattedExperience = (profile.experience || []).map((exp) => ({
    organization: exp.organization,
    role: exp.role,
    type: exp.type,
    startDate: exp.startDate,
    endDate: exp.endDate,
    present: exp.present,
    bullets: exp.bullets,
  }))

  const content = {
    success: true,
    summary: adaptiveSummary,
    skills: formattedSkills,
    projects: projectSummaries,
    experience: formattedExperience,
    matchScore: matchAnalysis.overallScore,
    strongMatches: matchAnalysis.strongMatches,
    partialMatches: matchAnalysis.partialMatches,
    missingMatches: matchAnalysis.missingMatches,
  }

  // Save version history
  try {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const profilePath = path.dirname(path.dirname(process.argv[1])) // scripts/resume/../content/profile.json
    const versionsPath = path.join(profilePath, '..', 'content', 'resumes', 'versions.json')
    const versionId = saveResumeVersion(
      {
        company: matchAnalysis.company || 'Unknown',
        role: matchAnalysis.role || 'Unknown',
        date: new Date().toISOString().slice(0, 10),
        matchScore: matchAnalysis.overallScore,
        resumeType: jobType,
        contentId: `gen-${Date.now()}`,
        verified: true,
      },
      versionsPath
    )
    console.log('[content-gen] Saved version history: ' + versionId)
  } catch (e) {
    // Non-critical - version history failure doesn't block resume generation
    console.log('[content-gen] Version history: skipped (' + e.message + ')')
  }

  return content
}
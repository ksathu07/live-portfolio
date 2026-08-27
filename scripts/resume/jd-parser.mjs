/**
 * JD Parser Engine
 * Extracts structured requirements from a job description.
 * Input: full job description text (pasted) + optional URL
 * Output: JSON with categorized requirements (Required vs Preferred)
 *
 * Safety: Never invents requirements. Only extracts what's in the text.
 * Ambiguous/unknown facts are marked [unsure].
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

/* ── helpers ────────────────────────────────────────────────────────────── */

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function dedupe(arr) {
  return [...new Set(arr)]
}

/* ── core parsing ───────────────────────────────────────────────────────── */

export function parseJobDescription(jdText, jdUrl = null) {
  if (!jdText || jdText.trim().length === 0) {
    throw new Error('Job description text is required')
  }

  const text = jdText.trim()
  const requirements = {
    technical: { required: [], preferred: [] },
    softSkills: { required: [], preferred: [] },
    experience: { years: null, internship: false, project: false, domain: [] },
    education: { level: null },
    keywords: { required: [], preferred: [] },
    responsibilities: [],
    company: null,
    role: null,
    sourceUrl: jdUrl || null,
  }

  // --- Company extraction ---
  // Pattern: "Company Name is seeking..." at the very start of the first line
  const firstLine = text.split('\n')[0]
  const companyPattern = /^([A-Z][A-Za-z0-9\s&.'-]{2,30}(?:\s+[A-Z][A-Za-z0-9\s&.'-]{1,10})?)\s+is\s+seeking/i
  const companyMatch = firstLine.match(companyPattern)
  if (companyMatch) {
    requirements.company = companyMatch[1].trim()
  } else {
    // Alternative: look for "Company Name" at start followed by "seeking", "hiring", "looking"
    const altMatch = text.match(/^([A-Z][A-Za-z0-9\s&.'-]{3,40})\s+(?:is|are)\s+(?:seeking|hiring|looking for)/i)
    if (altMatch) {
      requirements.company = altMatch[1].trim()
    }
  }

  // --- Role extraction ---
  // Extract role title - look for job title patterns in the JD text.
  // Priority: 1) after "position/role/job" keywords, 2) "is seeking a" pattern, 3) standalone title
  // We avoid matching the company name as the role.
  
  // Helper: check if a string looks like the company we already captured
  const looksLikeCompany = (str) => {
    if (!requirements.company) return false
    return str.toLowerCase().includes(requirements.company.toLowerCase())
  }

  // 1) Try extracting role after "position/role/job" keywords
  let role = null
  const roleAfterKW = text.match(/(?:position|role|job)\s+(.+?)(?:\n|(?=\s+responsibilities))(?:$|\s+required)/i)
  if (roleAfterKW && roleAfterKW[1]) {
    let candidate = roleAfterKW[1].trim()
    // Remove trailing "3+ years experience", etc.
    candidate = candidate.replace(/\s+\d+[+\s]?years?[^.]*$/i, '').trim()
    candidate = candidate.replace(/\s+(?:required|responsibilities)$/i, '').trim()
    // If the candidate starts with the company name, skip it
    if (!looksLikeCompany(candidate)) {
      // Keep only first 4 words (usually the title)
      const w = candidate.split(/\s+/)
      candidate = w.slice(0, 4).join(' ')
      // Check if it contains a job type word
      const jobTypes = ['engineer', 'developer', 'intern', 'analyst', 'specialist', 'manager', 'director', 'lead', 'architect', 'designer']
      const hasJobType = jobTypes.some(t => candidate.toLowerCase().includes(t))
      if (hasJobType || candidate.split(/\s+/).length <= 4) {
        role = candidate
      }
    }
  }

// 2) Try "Company is seeking a Role" pattern
  if (!role) {
    const seekingPattern = text.match(/^(.+?)\s+is\s+seeking\s+a\s+(.+?)(?:\n|$)/i)
    if (seekingPattern) {
      const potentialCompany = seekingPattern[1].trim()
      let potentialRole = seekingPattern[2].trim()
      // Only use if the "company" isn't the one we already captured, or if it makes sense
      if (potentialRole && !looksLikeCompany(potentialRole)) {
        // Extract just the role title (first sentence or up to first period/bullet)
        // The role title is typically the first phrase before "Required:", "Responsibilities:", etc.
        const roleTitleMatch = potentialRole.match(/^(.+?)(?:\.|Required:|Responsibilities:|\n)/i)
        if (roleTitleMatch && roleTitleMatch[1]) {
          potentialRole = roleTitleMatch[1].trim()
        }
        // Clean up the role
        potentialRole = potentialRole.replace(/\s+\d+[+\s]?years?[^.]*$/i, '').trim()
        potentialRole = potentialRole.replace(/\s+(?:required|responsibilities)$/i, '').trim()
        const rWords = potentialRole.split(/\s+/)
        // Keep if it's short (3-4 words) or ends with a job type
        const jobTypes = ['engineer', 'developer', 'intern', 'analyst', 'specialist', 'manager', 'director', 'lead', 'architect', 'designer']
        const endsWithJobType = jobTypes.some(t => potentialRole.toLowerCase().endsWith(t))
        const isShort = rWords.length <= 4
        if (endsWithJobType || isShort) {
          role = potentialRole
        }
      }
    }
  }

  // 3) Try standalone role title early in the document
  if (!role) {
    // Look for a capitalized phrase that looks like a role (2-4 words, contains a job type)
    const earlyText = text.substring(0, 400)
    const titlePattern = earlyText.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\s+(?:engineer|developer|intern|analyst|specialist|manager|director|lead|architect|designer)?/i)
    if (titlePattern && titlePattern[1]) {
      const candidate = titlePattern[1].trim()
      // Skip if it's the company name
      if (!looksLikeCompany(candidate) && candidate !== requirements.company) {
        const cWords = candidate.split(/\s+/)
        if (cWords.length >= 2 && cWords.length <= 4) {
          role = candidate
        }
      }
    }
  }

  // Final validation and cleanup
  if (role) {
    // Remove any remaining year/experience suffixes
    role = role.replace(/\s+\d+[+\s]?years?[^.]*$/i, '').trim()
    role = role.replace(/\s+(?:required|responsibilities)$/i, '').trim()
    // One more company check
    if (requirements.company && role.toLowerCase() === requirements.company.toLowerCase()) {
      role = null
    } else {
      requirements.role = role
    }
  }

  // --- Technical Requirements ---
  const techKeywords = [
    'python', 'java', 'javascript', 'typescript', 'c++', 'c#', 'go', 'rust', 'ruby', 'php', 'scala', 'r', 'matlab',
    'react', 'next.js', 'angular', 'vue', 'express', 'django', 'flask', 'fastapi', 'spring', 'asp.net',
    'redux', 'nestjs', 'svelte', 'jQuery', 'bootstrap', 'tailwind', 'material-ui',
    'sql', 'postgresql', 'mysql', 'mongodb', 'redis', 'elasticsearch', 'cassandra', 'dynamodb',
    'aws', 'azure', 'gcp', 'google cloud', 'heroku', 'docker', 'kubernetes', 'k8s', 'jenkins', 'gitlab ci',
    'circleci', 'terraform', 'ansible', 'cloudformation',
    'machine learning', 'deep learning', 'ai', 'artificial intelligence', 'nlp', 'computer vision', 'tensorflow', 'pytorch',
    'scikit-learn', 'keras', 'pandas', 'numpy', 'opencv',
    'git', 'ci/cd', 'agile', 'scrum', 'rest api', 'graphql', 'microservices', 'event-driven',
    // Handle node.js specially - the dot is tricky
    'node.js', 'nodejs',
  ]

  // Build regex patterns
  const techPatterns = techKeywords.map(tech => {
    const escaped = escapeRegex(tech.replace('.', '\\.'))
    return new RegExp(`(?:^|[\\s(,])(${escaped})([\\s,.;)!?|$])`, 'gi')
  })

  for (let i = 0; i < techKeywords.length; i++) {
    const tech = techKeywords[i]
    const pattern = techPatterns[i]
    const matches = text.match(pattern)
    if (matches && matches.length > 0) {
      const lastMatch = matches[matches.length - 1]
      const matchIdx = text.indexOf(lastMatch)
      const contextStart = Math.max(0, matchIdx - 100)
      const contextEnd = Math.min(text.length, matchIdx + 100)
      const context = text.substring(contextStart, contextEnd).toLowerCase()

      const isRequired = context.includes('required') ||
        context.includes('must') ||
        context.includes('experience with') ||
        context.includes('proficiency in') ||
        context.includes('strong experience') ||
        context.includes('knowledge of')

      if (isRequired) {
        const existing = requirements.technical.required.find(r => r.toLowerCase() === tech)
        if (!existing) requirements.technical.required.push(tech)
      } else {
        const existing = requirements.technical.preferred.find(r => r.toLowerCase() === tech)
        if (!existing) requirements.technical.preferred.push(tech)
      }
    }
  }

  // --- Soft Skills ---
  const softSkillKeywords = [
    'communication', 'leadership', 'teamwork', 'problem solving', 'problem-solving',
    'ownership', 'adaptability', 'time management', 'organization', 'critical thinking',
    'analytical', 'creative', 'detail-oriented', 'self-motivated', 'collaborative',
  ]

  for (const skill of softSkillKeywords) {
    const escaped = escapeRegex(skill)
    const pattern = new RegExp(`(?:^|[\\s(,])(${escaped})([\\s,.;)!?]|$)`, 'gi')
    const matches = text.match(pattern)
    if (matches && matches.length > 0) {
      const lastMatch = matches[matches.length - 1]
      const matchIdx = text.indexOf(lastMatch)
      const contextStart = Math.max(0, matchIdx - 80)
      const contextEnd = Math.min(text.length, matchIdx + 80)
      const context = text.substring(contextStart, contextEnd).toLowerCase()

      const isRequired = context.includes('required') ||
        context.includes('strong') ||
        context.includes('excellent') ||
        context.includes('good') ||
        context.includes('proven') ||
        context.includes('ability to')

      if (isRequired) {
        const existing = requirements.softSkills.required.find(r => r.toLowerCase() === skill)
        if (!existing) requirements.softSkills.required.push(skill)
      } else {
        const existing = requirements.softSkills.preferred.find(r => r.toLowerCase() === skill)
        if (!existing) requirements.softSkills.preferred.push(skill)
      }
    }
  }

  // --- Experience Requirements ---
  const expMatch = text.match(/(?:(\d+)[\s-]?(?:years?|yrs?|years of experience)|minimum (\d+)[\s-]?(?:years?|yrs?))/i)
  if (expMatch) {
    requirements.experience.years = parseInt(expMatch[1] || expMatch[2], 10)
  }

  const internMatch = text.match(/(?:intern|internship|co-op|undergraduate|graduate)/i)
  if (internMatch) {
    requirements.experience.internship = true
  }

  const projectMatch = text.match(/(?:project|projects?)[\s:]+(.+?)(?:\n|$)/i)
  if (projectMatch) {
    requirements.experience.project = true
  }

  // --- Education Requirements ---
  const educationKeywords = ['bs', 'ba', 'b.s.', 'b.a.', 'ms', 'm.s.', 'm.a.', 'phd', 'ph.d.', 'degree', 'education']
  for (const kw of educationKeywords) {
    const escaped = escapeRegex(kw)
    const pattern = new RegExp(`(?:^|[\\s(,])(${escaped})([\\s,.;)!?]|$)`, 'gi')
    const matches = text.match(pattern)
    if (matches && matches.length > 0) {
      requirements.education.level = 'degree'
      break
    }
  }

  // --- Keywords (targeted ATS terms) ---
  // Only extract terms that are likely important ATS keywords, excluding noise
  const skipSet = new Set()
  if (requirements.company) {
    const compLower = requirements.company.toLowerCase()
    skipSet.add(compLower)
    // Also skip common company suffixes manually
    for (const sfx of ['inc', 'ltd', 'corp', 'company']) {
      skipSet.add(compLower + sfx)
    }
  }
  if (requirements.role) {
    skipSet.add(requirements.role.toLowerCase())
  }
  const alwaysSkip = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'had', 'can', 'her', 'was',
    'too', 'only', 'way', 'new', 'want', 'could', 'been', 'people', 'than', 'then', 'now',
    'some', 'make', 'like', 'time', 'year', 'your', 'good', 'many', 'over', 'just', 'form',
    'first', 'well', 'also', 'play', 'life', 'back', 'work', 'know', 'out', 'into', 'who',
    'get', 'up', 'of', 'us', 'our', 'its', 'it', 'is', 'in', 'on', 'at', 'by', 'as'
  ])

  const capWordMatches = text.match(/\b[A-Z][A-Za-z0-9]{2,}\b/g) || []
  const seenKw = new Set()

  for (const word of capWordMatches) {
    const lower = word.toLowerCase()
    if (alwaysSkip.has(lower)) continue
    if (skipSet.has(lower)) continue
    if (seenKw.has(lower)) continue
    seenKw.add(lower)

    // Check context for required vs preferred
    const idx = text.indexOf(word)
    if (idx > -1) {
      const context = text.substring(Math.max(0, idx - 50), idx + 50).toLowerCase()
      const isRequired = context.includes('required') || context.includes('must') || context.includes('essential')

      // Heuristic: the word has a lowercase letter (real word) and appears in a meaningful context
      const hasLetter = /[a-z]/.test(word)
      const notJustFiller = !context.match(/^\s*(a |an |the |is |are |was |were )\s*$/i)

      if (hasLetter && notJustFiller) {
        if (isRequired) {
          const inReq = requirements.keywords.required.some(r => r.toLowerCase() === lower)
          const inPref = requirements.keywords.preferred.some(r => r.toLowerCase() === lower)
          if (!inReq && !inPref) requirements.keywords.required.push(word)
        } else {
          const inReq = requirements.keywords.required.some(r => r.toLowerCase() === lower)
          const inPref = requirements.keywords.preferred.some(r => r.toLowerCase() === lower)
          if (!inReq && !inPref) requirements.keywords.preferred.push(word)
        }
      }
    }
  }

  // --- Responsibilities ---
  const respMatch = text.match(/(?:responsibilities|duties|will be responsible for)[:\s]+(.+?)(?:\n{2}|$)/i)
  if (respMatch) {
    requirements.responsibilities.push(respMatch[1].trim())
  }

  // --- Final object ---
  return {
    success: true,
    requirements: {
      technical: {
        required: dedupe(requirements.technical.required),
        preferred: dedupe(requirements.technical.preferred),
      },
      softSkills: {
        required: dedupe(requirements.softSkills.required),
        preferred: dedupe(requirements.softSkills.preferred),
      },
      experience: {
        years: requirements.experience.years,
        internship: requirements.experience.internship,
        project: requirements.experience.project,
        domain: dedupe(requirements.experience.domain),
      },
      education: {
        level: requirements.education.level === 'degree' ? 'degree' : null,
      },
      keywords: {
        required: dedupe(requirements.keywords.required),
        preferred: dedupe(requirements.keywords.preferred),
      },
      responsibilities: dedupe(requirements.responsibilities),
    },
    company: requirements.company,
    role: requirements.role,
    sourceUrl: requirements.sourceUrl,
    parsedAt: new Date().toISOString(),
  }
}

/* ── save to file (for CLI) ─────────────────────────────────────────────── */

export function saveParsed(result, outputPath) {
  mkdirSync(dirname(outputPath), { recursive: true })
  writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8')
  console.log(`[jd-parser] Saved parsed JD to ${outputPath}`)
}

/* ── CLI entry point ────────────────────────────────────────────────────── */

const arg = process.argv[2]
if (arg) {
  const jdText = arg
  try {
    const result = parseJobDescription(jdText)
    console.log(JSON.stringify(result, null, 2))

    // Save to content/jobs/parsed-jd.json relative to repo root
    const p = dirname(dirname(process.cwd()))
    const savePath = join(p, 'content', 'jobs', 'parsed-jd.json')
    const fs = await import('node:fs')
    fs.writeFileSync(savePath, JSON.stringify(result, null, 2), 'utf8')
    console.log(`[jd-parser] Saved to ${savePath}`)
  } catch (err) {
    console.error('Error:', err.message)
    process.exit(1)
  }
}
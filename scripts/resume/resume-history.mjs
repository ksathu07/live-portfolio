/* Resume History & Versions Management
 * Manages saved resume versions with company, role, date, match score.
 * Each version is a tailored view of the same master profile.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

/* ── helpers ────────────────────────────────────────────────────────────── */

function lc(s) {
  return String(s || '').toLowerCase().trim()
}

/* ── save resume version ──────────────────────────────────────────────────── */

export function saveResumeVersion(versionData, versionsDir) {
  // versionsDir = absolute path to the resumes directory (e.g., D:\Projects\Agents\Live-portfolio\content\resumes)
  mkdirSync(versionsDir, { recursive: true })

  // Load existing versions
  const versionsFile = join(versionsDir, 'resume-versions.json')
  let versions = []
  try {
    const raw = readFileSync(versionsFile, 'utf8')
    versions = JSON.parse(raw)
  } catch {
    versions = []
  }

  // Add new version (at the beginning, most recent first)
  const newVersion = {
    id: versionData.id || 'v-' + Date.now(),
    company: versionData.company || 'Unknown',
    role: versionData.role || 'Unknown',
    date: versionData.date || new Date().toISOString().slice(0, 10),
    matchScore: versionData.matchScore || 0,
    resumeType: versionData.resumeType || 'general',
    createdAt: versionData.createdAt || new Date().toISOString(),
    // Store content reference (not the full resume to save space)
    contentId: versionData.contentId || 'content-' + Date.now(),
    // Distinguish: portfolio-verified vs user-added
    verified: versionData.verified !== false, // default to true (portfolio-verified)
  }

  versions.unshift(newVersion) // add to front (most recent first)

  // Keep only last 50 versions to avoid bloat
  const maxVersions = 50
  const limitedVersions = versions.slice(0, maxVersions)

  writeFileSync(versionsFile, JSON.stringify(limitedVersions, null, 2), 'utf8')
  console.log('[resume-history] Saved version ' + newVersion.id)

  return newVersion.id
}

/* ── load resume versions ──────────────────────────────────────────────── */

export function loadResumeVersions(versionsDir) {
  const versionsFile = join(versionsDir, 'resume-versions.json')
  try {
    const raw = readFileSync(versionsFile, 'utf8')
    return JSON.parse(raw)
  } catch {
    return []
  }
}

/* ── delete resume version ─────────────────────────────────────────────── */

export function deleteResumeVersion(versionId, versionsDir) {
  const versionsFile = join(versionsDir, 'resume-versions.json')
  try {
    let versions = loadResumeVersions(versionsDir)
    versions = versions.filter((v) => v.id !== versionId)
    writeFileSync(versionsFile, JSON.stringify(versions, null, 2), 'utf8')
    console.log('[resume-history] Deleted version ' + versionId)
    return true
  } catch {
    console.error('[resume-history] Error deleting version')
    return false
  }
}

/* ── get version by id ─────────────────────────────────────────────────── */

export function getResumeVersion(versionId, versionsDir) {
  const versions = loadResumeVersions(versionsDir)
  return versions.find((v) => v.id === versionId) || null
}

/* ── CLI entry point ──────────────────────────────────────────────────── */

const versionsDir = process.argv[2]

if (versionsDir) {
  try {
    // Example: save a version
    const versionId = saveResumeVersion(
      {
        id: 'v-' + Date.now(),
        company: process.argv[3] || 'Amazon Web Services',
        role: process.argv[4] || 'SDE Intern',
        date: process.argv[5] || new Date().toISOString().slice(0, 10),
        matchScore: parseFloat(process.argv[6]) || 0,
        resumeType: process.argv[7] || 'fulltime',
        contentId: 'content-' + Date.now(),
        verified: true,
      },
      path.resolve(versionsDir)
    )

    console.log('Saved version ID:', versionId)

    // Load and display all versions
    const versions = loadResumeVersions(path.resolve(versionsDir))
    console.log('Resume versions (' + versions.length + '):')
    versions.forEach((v, i) => {
      console.log(' ' + (i + 1) + '. ' + v.company + ' - ' + v.role + ' - Score: ' + v.matchScore + '% - ' + v.resumeType)
    })
  } catch (err) {
    console.error('Error: ' + err.message)
    process.exit(1)
  }
}
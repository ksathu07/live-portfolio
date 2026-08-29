#!/usr/bin/env node
/**
 * CLARA Auto-Sync (mode B: stop-at-proposal)
 *
 * One-click sync for the owner:
 *   1. Run all snapshots (github, personal, projects, personal-ingest)
 *   2. Detect NEW project folders in the project root (D:\Projects)
 *   3. Push NEW projects to GitHub (standing owner instruction)
 *   4. Draft a proposal skeleton into content/proposed/
 *   5. Write a readable summary log into content/sync-logs/
 *
 * Mode B stops at the proposal: the owner reviews it, then tells CLARA
 * "approved" (or revises) and CLARA curates + applies it to the SSOT.
 *
 * Safety rules baked in:
 *   - Only NEW project folders are pushed (fresh repos, never overwrite).
 *   - Changed EXISTING projects are reported in the log, never auto-pushed
 *     (build artifacts / secrets could ride along).
 *   - A .gitignore is added to new repos before the first commit.
 *   - No SSOT write, no deploy — that stays behind the approval gate.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.dirname(__dirname);
const scriptsDir = __dirname;

const config = JSON.parse(readFileSync(path.join(rootDir, 'clara.config.json'), 'utf8'));
const projectRoot = config.sources.projectRoot;
const personalRoot = config.sources.personalFolder;
const knownDirs = config.projectDirectories || [];
const excludeNames = config.excludeProjectNames || [];
const owner = config.owner.github_username;

const today = new Date().toISOString().slice(0, 10);
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);

const log = [];
function say(msg) { log.push(msg); console.log(msg); }

function run(script, args = []) {
  const result = spawnSync('node', [path.join(scriptsDir, script), ...args], {
    cwd: rootDir, stdio: 'pipe', encoding: 'utf8',
  });
  return { ok: result.status === 0, out: (result.stdout || '') + (result.stderr || '') };
}

function runGh(args, cwd) {
  const result = spawnSync('gh', args, { cwd, stdio: 'pipe', encoding: 'utf8' });
  return { ok: result.status === 0, out: (result.stdout || '').trim(), err: (result.stderr || '').trim() };
}

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function hasCodeFiles(dir) {
  const codeExts = new Set(['.py', '.js', '.ts', '.tsx', '.jsx', '.html', '.css', '.dart', '.c', '.cpp', '.java', '.go', '.rs', '.sh', '.bat', '.json', '.yaml', '.yml']);
  try {
    for (const entry of readdirSync(dir)) {
      if (entry.startsWith('.') || entry === 'node_modules' || entry === 'venv' || entry === '.venv') continue;
      const full = path.join(dir, entry);
      if (statSync(full).isFile() && codeExts.has(path.extname(entry).toLowerCase())) return true;
    }
  } catch { /* ignore */ }
  return false;
}

function codeStats(dir) {
  const codeExts = new Set(['.py', '.js', '.ts', '.tsx', '.jsx', '.html', '.css', '.dart', '.c', '.cpp', '.java', '.go', '.rs', '.sh', '.bat', '.json', '.yaml', '.yml']);
  let files = 0, bytes = 0;
  try {
    for (const entry of readdirSync(dir)) {
      if (entry.startsWith('.') || entry === 'node_modules' || entry === 'venv' || entry === '.venv') continue;
      const full = path.join(dir, entry);
      if (statSync(full).isFile() && codeExts.has(path.extname(entry).toLowerCase())) {
        files++;
        bytes += statSync(full).size;
      }
    }
  } catch { /* ignore */ }
  return { files, bytes };
}

function hasRemote(dir) {
  const r = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: dir, stdio: 'pipe', encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim().length > 0;
}

function detectTech(dir) {
  const tech = [];
  const files = new Set();
  try { for (const e of readdirSync(dir)) files.add(e.toLowerCase()); } catch { /* ignore */ }
  if (files.has('package.json')) tech.push('Node.js');
  if (files.has('requirements.txt') || files.has('pyproject.toml')) tech.push('Python');
  if (files.has('pubspec.yaml')) tech.push('Flutter');
  if (files.has('index.html')) tech.push('HTML');
  if (files.has('style.css')) tech.push('CSS');
  if (files.has('script.js')) tech.push('JavaScript');
  if (files.has('docker-compose.yml') || files.has('docker-compose.yaml')) tech.push('Docker');
  if (tech.length === 0) tech.push('Code');
  return tech;
}

function readReadme(dir) {
  for (const name of ['README.md', 'readme.md', 'README.txt']) {
    const p = path.join(dir, name);
    if (existsSync(p)) {
      try {
        const text = readFileSync(p, 'utf8').trim();
        return text.slice(0, 600);
      } catch { return null; }
    }
  }
  return null;
}

function gitignoreFor(tech) {
  const lines = ['# CLARA auto-generated .gitignore', '', '# Environment', '.env', '.env.local', '', '# OS', 'Thumbs.db', '.DS_Store', ''];
  if (tech.includes('Python')) {
    lines.push('# Python', '__pycache__/', '*.py[cod]', '.venv/', 'venv/', '.pytest_cache/', '', '# Local runtime data & logs', 'data/', 'logs/', '', '# Build output', 'dist/', '*.exe', '');
  }
  if (tech.includes('Node.js')) {
    lines.push('# Node', 'node_modules/', '.next/', 'out/', 'dist/', '');
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------- snapshots
say('========================================');
say('  CLARA Auto-Sync (mode B: stop-at-proposal)');
say('========================================\n');

say('[1/5] Running snapshots...');
const snapshots = [
  ['github-snapshot.mjs', 'GitHub'],
  ['personal-snapshot.mjs', 'Personal'],
  ['projects-snapshot.mjs', 'Projects'],
  ['personal-ingest.mjs', 'Personal ingest'],
];
for (const [script, label] of snapshots) {
  const r = run(script);
  say(`  ${label}: ${r.ok ? 'OK' : 'FAILED'}`);
  if (!r.ok) say(`    ${r.out.split('\n').filter(Boolean).slice(-3).join('\n    ')}`);
}

// ---------------------------------------------------------------- detect new projects
say('\n[2/5] Detecting new project folders...');
const newProjects = [];
const smallProjects = [];
function scanDir(dir, relPrefix) {
  let entries = [];
  try { entries = readdirSync(dir); } catch { return; }
  for (const entry of entries) {
    if (entry.startsWith('.') || excludeNames.includes(entry)) continue;
    const full = path.join(dir, entry);
    if (!statSync(full).isDirectory()) continue;
    const rel = relPrefix ? `${relPrefix}/${entry}` : entry;
    if (knownDirs.includes(rel)) continue;
    if (hasCodeFiles(full)) {
      const stats = codeStats(full);
      // Substantial = >= 2 code files AND >= 3KB of code (skips tiny course exercises)
      if (stats.files >= 2 && stats.bytes >= 3000) newProjects.push({ rel, abs: full, name: entry });
      else smallProjects.push({ rel, stats });
    } else {
      scanDir(full, rel); // one level deeper (e.g. AI Hack/private_ai_copilot)
    }
  }
}
scanDir(projectRoot, '');

if (newProjects.length === 0) {
  say('  No new substantial project folders detected.');
} else {
  for (const p of newProjects) say(`  NEW: ${p.rel}`);
}
if (smallProjects.length > 0) {
  say(`  Skipped (too small for a repo): ${smallProjects.map((p) => p.rel).join(', ')}`);
}

// ---------------------------------------------------------------- push new projects to GitHub
say('\n[3/5] Pushing new projects to GitHub...');
const githubSnapshotPath = path.join(rootDir, 'content', 'snapshots', 'github.json');
let existingRepos = new Set();
try {
  const ghSnap = JSON.parse(readFileSync(githubSnapshotPath, 'utf8'));
  existingRepos = new Set((ghSnap.repos || []).map((r) => r.name.toLowerCase()));
} catch { /* snapshot may be missing */ }

const pushed = [];
for (const p of newProjects) {
  const repoName = slugify(p.name);
  if (existingRepos.has(repoName.toLowerCase())) {
    say(`  ${p.rel}: repo "${repoName}" already exists on GitHub — skipping push.`);
    continue;
  }
  if (existsSync(path.join(p.abs, '.git')) && hasRemote(p.abs)) {
    say(`  ${p.rel}: already a git repo with a remote — skipping push.`);
    continue;
  }
  const tech = detectTech(p.abs);
  if (!existsSync(path.join(p.abs, '.gitignore'))) {
    writeFileSync(path.join(p.abs, '.gitignore'), gitignoreFor(tech), 'utf8');
  }
  const init = spawnSync('git', ['init', '-b', 'main'], { cwd: p.abs, stdio: 'pipe', encoding: 'utf8' });
  if (init.status !== 0) { say(`  ${p.rel}: git init failed — skipping.`); continue; }
  spawnSync('git', ['add', '-A'], { cwd: p.abs, stdio: 'pipe', encoding: 'utf8' });
  const commit = spawnSync('git', ['commit', '-m', `Initial commit: ${p.name}`], { cwd: p.abs, stdio: 'pipe', encoding: 'utf8' });
  if (commit.status !== 0) { say(`  ${p.rel}: commit failed (${(commit.stderr || '').trim().slice(0, 120)}) — skipping.`); continue; }
  const desc = (readReadme(p.abs) || `${p.name} — new project`).split('\n')[0].slice(0, 100);
  const create = runGh(['repo', 'create', repoName, '--public', '--source', '.', '--push', '--description', desc], p.abs);
  if (create.ok) {
    say(`  PUSHED: ${p.rel} -> https://github.com/${owner}/${repoName}`);
    pushed.push({ rel: p.rel, repo: `https://github.com/${owner}/${repoName}`, tech, readme: readReadme(p.abs) });
  } else {
    say(`  ${p.rel}: repo create failed (${create.err.slice(0, 120)}) — check gh auth.`);
  }
}

// ---------------------------------------------------------------- draft proposal
say('\n[4/5] Drafting proposal...');
const profilePath = path.join(rootDir, 'content', 'profile.json');
let profile = { profile: { facts: [] }, proof: {}, meta: { sourceFiles: [] } };
try { profile = JSON.parse(readFileSync(profilePath, 'utf8')); } catch { /* fresh profile */ }

const actions = {};

if (pushed.length > 0) {
  actions['projects.add'] = pushed.map((p) => ({
    id: slugify(p.name),
    name: p.name,
    tagline: null,
    description: (p.readme || `${p.name} — new project detected by auto-sync.`).split('\n')[0].slice(0, 300),
    tech: p.tech,
    year: String(new Date().getFullYear()),
    status: 'in-development',
    links: { repo: p.repo, demo: null, video: null },
    highlights: [],
    source: `local ${p.rel} folder + github.json`,
  }));
}

// proof records from personal-ingest not already in the SSOT (dedupe by id AND normalized path)
const ingestPath = path.join(rootDir, 'content', 'proposed', 'personal-ingest.json');
if (existsSync(ingestPath)) {
  try {
    const ingest = JSON.parse(readFileSync(ingestPath, 'utf8'));
    const existingPaths = new Set(Object.values(profile.proof || {}).map((p) => p.path).filter(Boolean));
    const newProof = Object.entries(ingest.proof || {}).filter(([id, rec]) => {
      if (profile.proof[id]) return false;
      // ingest paths are subfolder-relative; SSOT paths are personal-root-relative
      const normPath = rec.source ? `${rec.source.replace(/^personal\//, '')}/${rec.path}` : rec.path;
      return !existingPaths.has(normPath);
    });
    if (newProof.length > 0) {
      actions['proof.add'] = newProof.map(([id, rec]) => ({ ...rec, id }));
    }
  } catch { /* ignore */ }
}

// repo count fact
try {
  const ghSnap = JSON.parse(readFileSync(githubSnapshotPath, 'utf8'));
  const repoCount = (ghSnap.repos || []).length;
  const fact = (profile.profile.facts || []).find((f) => f.label === 'GitHub public repos');
  if (fact && String(fact.value) !== String(repoCount)) {
    actions['profile.facts.update'] = { label: 'GitHub public repos', value: String(repoCount), note: `auto-sync: ${fact.value} -> ${repoCount}` };
  }
} catch { /* ignore */ }

if (Object.keys(actions).length === 0) {
  say('  Nothing new to propose — SSOT is already up to date.');
} else {
  const proposal = {
    schema: 'proposal/v1',
    date: today,
    topic: 'Auto-sync (shortcut) — draft for CLARA curation',
    status: 'pending',
    summary: `Auto-detected by sync-my-data shortcut. ${pushed.length} new project(s) pushed to GitHub. Draft actions need CLARA curation before approval.`,
    actions,
  };
  const proposalPath = path.join(rootDir, 'content', 'proposed', `${today}-auto-sync-${stamp.slice(11, 16).replace(/:/g, '')}.json`);
  writeFileSync(proposalPath, JSON.stringify(proposal, null, 2), 'utf8');
  say(`  Draft proposal written: content/proposed/${path.basename(proposalPath)}`);
}

// ---------------------------------------------------------------- summary log
say('\n[5/5] Writing summary log...');
const logDir = path.join(rootDir, 'content', 'sync-logs');
mkdirSync(logDir, { recursive: true });
const logPath = path.join(logDir, `${stamp}.md`);
const md = [
  `# CLARA Auto-Sync — ${today}`,
  '',
  '## What happened',
  ...log.map((l) => l.replace(/^/gm, '> ')),
  '',
  '## Next step',
  'Review the draft proposal, then tell CLARA: **"approved"** (or revise).',
  'CLARA will curate the draft, apply it to the SSOT, validate, mirror, commit and deploy.',
  '',
].join('\n');
writeFileSync(logPath, md, 'utf8');
say(`  Log: content/sync-logs/${path.basename(logPath)}`);

say('\n========================================');
say('  DONE — mode B: proposal ready for review.');
say('  Tell CLARA "approved" (or revise) to finish the sync.');
say('========================================');
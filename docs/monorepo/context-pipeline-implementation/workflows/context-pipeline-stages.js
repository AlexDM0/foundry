export const meta = {
  name: 'context-pipeline-stages',
  description: 'Run stages of the context pipeline back to back: cut each stage (drafted during the previous one), start every package as soon as what it depends on is merged, review with fixing reviewers, merge one at a time, verify each stage',
  phases: [
    { title: 'Cut' },
    { title: 'Design' },
    { title: 'Build' },
    { title: 'Review' },
    { title: 'Fix' },
    { title: 'Integrate' },
    { title: 'Stage end' },
  ],
}

const MAIN = '/Users/alexdemulder/development/forge'
const RUN_ROOT = MAIN + '/.claude/worktrees/forge-context-pipeline-eb2941'
const RUN_BRANCH = 'claude/forge-context-pipeline-eb2941'
const RUN = 'docs/monorepo/context-pipeline-implementation'

function worktreeOf(key) { return `${MAIN}/.claude/worktrees/${key}` }
function branchOf(key) { return `${RUN_BRANCH}-${key}` }

function rulesFor(stage) { return `
Documents, in order of authority: docs/monorepo/context-pipeline.md section 2 (decisions 1 to 183, the final word); apps/gaia/docs/design/pipeline.md with dark-mapping.md; older docs; the code. The map: docs/monorepo/context-pipeline-handoff.md (sections 3 to 8; section 7 holds the stages and packages and the hot files' owner table). The run's folder ${RUN}/: README.md, the design notes (*.md named for a package, e.g. 1A-pipeline-record.md, 2A-storage-and-artifacts.md, 0C-frozen-table-plan.md, 1H-...), the cuts (cut-stage-0-1.md: its section 1 "How every package runs" binds every stage: worktrees, branches, lines, "Every commit is green", "Add beside, remove last", recordings one at a time; and cut-stage-${stage}.md for this stage), run-readings.md, stage-*-leftovers.md, lines/ (lines between packages; *-unowned.md), reviews/. Rules: CLAUDE.md, .claude/rules/forge.md, gaia.md, skills.md, design-system.md (+ the library's CONSTITUTION.md), flint.md, ~/coding-conventions-new.md: read them before changing code.
Hard rules: never run a forge verb against a real home; never read or write ~/.forge-monitor or ~/.gaia; never run init/update/clear here; never push; never commit to main; never --no-verify; never a bare git stash. One plain subject line per commit as a person would write it, no AI attribution. The pre-commit hook runs bun run lint and bun run typecheck at the root; every commit must pass it. Never change a package.json to make a check pass. Full descriptive names, no abbreviations; comments one or two lines, none naming a ticket, decision, question, plan section or artboard. New agent prompts, skills, briefs and templates are written in ASD-STE100. A change that makes a rule untrue updates the rule file in the same change.
User has said: no more questions, just build, finish the full job. Where a question of behaviour comes up that no decision settles, build Claude's recommendation, record it in ${RUN}/run-readings.md (package, question, options, reading built, why), and go on.` }

function common(pkg) {
  const wt = worktreeOf(pkg.key), br = branchOf(pkg.key)
  return `
You work on forge's context pipeline run, stage ${pkg.stage}, package ${pkg.id}, in the git worktree ${wt} (branch ${br}). Work only there; every path is relative to it. If your tools refuse writes outside the session's first worktree, switch into ${wt} with EnterWorktree. The run's branch is ${RUN_BRANCH} (worktree ${RUN_ROOT}); do not change that worktree unless your task says so.
${rulesFor(pkg.stage)}
REQUIRED FIRST READ, whatever your role (builder, reviewer, fixer, integrator): open ~/coding-conventions-new.md with the Read tool and read it in full before you read or change any code, and hold every line you write or judge to it. A summary in this prompt does not replace it.
Change only the files your package owns (cut-stage-${pkg.stage}.md, your entry); what you need in another package's file goes as lines in ${RUN}/lines/${pkg.key}-to-<taker>.md; an unowned file goes in ${RUN}/lines/${pkg.key}-unowned.md with a proposed owner, unless the cut lets you take it. Read every lines/*-to-${pkg.key}.md and apply it. Recordings are taken only at the end of your work.
Verify with the workspace's own scripts: bun run verify:forge / verify:gaia at the root, bun run typecheck and bun test <files> in the app; the cut names which specs, if any, may be red at your point; everything else must be green.`
}

const PLAN = {
  type: 'object',
  properties: {
    packages: {
      type: 'array',
      description: 'every package of the stage; each starts as soon as every package in its dependsOn is merged; packages that may run at the same time never own the same file',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'e.g. 4.B' },
          key: { type: 'string', description: 'worktree key, e.g. 4-B' },
          title: { type: 'string' },
          effort: { type: 'string', enum: ['medium', 'high'] },
          note: { type: 'string', description: 'design note file name if the package writes a design note first; empty otherwise' },
          designOnly: { type: 'boolean' },
          designTask: { type: 'string' },
          task: { type: 'string', description: 'what to build, pointing at the cut entry' },
          checks: { type: 'string', description: 'checks after its merge beyond typecheck and lint' },
          dependsOn: { type: 'array', items: { type: 'string' }, description: 'ids of packages of this stage that must be merged before this one is cut' },
        },
        required: ['id', 'key', 'title', 'effort', 'note', 'designOnly', 'designTask', 'task', 'checks', 'dependsOn'],
      },
    },
    summary: { type: 'string' },
  },
  required: ['packages', 'summary'],
}
const BUILD_RESULT = {
  type: 'object',
  properties: { done: { type: 'boolean' }, commits: { type: 'array', items: { type: 'string' } }, verify: { type: 'string' }, summary: { type: 'string' }, leftOpen: { type: 'array', items: { type: 'string' } } },
  required: ['done', 'commits', 'verify', 'summary', 'leftOpen'],
}
const FINDINGS = {
  type: 'object',
  properties: { findings: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, severity: { type: 'string', enum: ['blocking', 'major', 'minor'] }, claim: { type: 'string' }, evidence: { type: 'string' }, proposedFix: { type: 'string' } }, required: ['id', 'severity', 'claim', 'evidence', 'proposedFix'] } } },
  required: ['findings'],
}
const INTEGRATE_RESULT = {
  type: 'object',
  properties: { merged: { type: 'boolean' }, mergeCommit: { type: 'string' }, checks: { type: 'string' }, problems: { type: 'array', items: { type: 'string' } } },
  required: ['merged', 'mergeCommit', 'checks', 'problems'],
}

async function design(pkg) {
  const notePath = `${RUN}/${pkg.note}`
  await agent(`${common(pkg)}
First create the worktree if it does not exist: git -C ${MAIN} worktree add ${worktreeOf(pkg.key)} -b ${branchOf(pkg.key)} ${RUN_BRANCH}; then bun install --frozen-lockfile there.
Write the design note of ${pkg.id} as ${notePath} (a short tracked note, before any code). ${pkg.designTask} Commit it on ${branchOf(pkg.key)}. Return a summary under 200 words.`, { label: `design:${pkg.id}`, phase: 'Design', model: 'opus', effort: pkg.effort })
  const noteLenses = ['THE DECISIONS AND THE SPECIFICATION (every decision of section 2 that touches it, 174 to 182 included; the spec sections it maps; the handoff entry\'s Goal and Done when)', 'THE CODE AND THE RULES (files it names exist and are described right on the run\'s branch now; rule files and ~/coding-conventions-new.md; architecture specs it would break; the cut\'s owners)']
  for (let i = 0; i < noteLenses.length; i++) {
    await agent(`${common(pkg)}
You are a reviewer of the design note ${notePath} in ${worktreeOf(pkg.key)}, and you fix what you find. Lens: ${noteLenses[i]}. Review adversarially; report only real defects with evidence. Fix each real defect in the note yourself; a behaviour no decision settles gets Claude's recommendation, recorded in run-readings.md. Record each finding (id ${pkg.id}-N${i}-n, severity, claim, how fixed) in a "Review" section at the note's end; commit on ${branchOf(pkg.key)}. Return under 150 words.`, { label: `review-note:${pkg.id}:${i}`, phase: 'Design', model: 'opus', effort: pkg.effort })
  }
}

async function buildAndReview(pkg) {
  const build = await agent(`${common(pkg)}
If the worktree ${worktreeOf(pkg.key)} does not exist, create it from the run's branch as it is now: git -C ${MAIN} worktree add ${worktreeOf(pkg.key)} -b ${branchOf(pkg.key)} ${RUN_BRANCH}; then bun install --frozen-lockfile there. If it exists, bring in the run's branch first (git merge ${RUN_BRANCH}) and commit green.
Build package ${pkg.id}. ${pkg.task}
Read your entry in ${RUN}/cut-stage-${pkg.stage}.md and in the handoff's section 7, the design note(s) it follows, and every lines file addressed to you before writing code. Meet its "Done when". Commit in sensible green steps. Update the run's README.md status line of ${pkg.id}. Finish with a clean worktree.
Return what you did, the commits, the verify result (which specs are red, if any, and why the cut allows it), and anything left open.`, { label: `build:${pkg.id}`, phase: 'Build', model: 'opus', effort: pkg.effort, schema: BUILD_RESULT })
  if (!build) throw new Error(`build of ${pkg.id} returned nothing`)
  const RE_REVIEW_THRESHOLD_LINES = 200
  const MAXIMUM_RE_REVIEWS = 2
  const REVIEW_RESULT = {
    type: 'object',
    properties: {
      findings: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, severity: { type: 'string', enum: ['blocking', 'major', 'minor'] }, claim: { type: 'string' }, outcome: { type: 'string', enum: ['fixed', 'escalated', 'not-fixed'] }, how: { type: 'string' } }, required: ['id', 'severity', 'claim', 'outcome', 'how'] } },
      startCommit: { type: 'string' },
      endCommit: { type: 'string' },
      codeAndSpecLinesChanged: { type: 'number' },
    },
    required: ['findings', 'startCommit', 'endCommit', 'codeAndSpecLinesChanged'],
  }
  const lenses = [
    { key: 'decisions', text: `THE DECISIONS AND THE DESIGN: hold the package's diff (git diff ${RUN_BRANCH}...HEAD) against its cut entry and handoff section 7 entry (Goal, Owns, Done when), its design note(s), decisions [1]-[182] and the specification. Hunt: a Done-when item not met or claimed falsely; behaviour against a decision; a file changed it does not own; a control offered that nothing runs yet; something missing.` },
    { key: 'code', text: `THE CODE AND THE RULES: hold the diff (git diff ${RUN_BRANCH}...HEAD) against CLAUDE.md, .claude/rules/*.md, ~/coding-conventions-new.md section by section (work at module load, the one environment module, atomic writes, the clock rules, factories over classes, boundaries and recordings, test isolation), and correctness. Run bun run typecheck, bun run lint and the package's specs yourself. Hunt: bugs, vacuous specs, abbreviations, comment rules, import direction, verdict-not-throw, ingestion/writer split, a removed export another package reads, recordings stamped authored, frozen tables retaken without reason, security of anything that runs scripts or takes secrets. Each convention finding cites the convention's section number (e.g. "conventions §8").` },
  ]
  function reviewPrompt(lensText, idPattern, focus) {
    return `${common(pkg)}
You are a reviewer of package ${pkg.id} in ${worktreeOf(pkg.key)}, and you fix what you find. Lens: ${lensText}
${focus}
First record the start commit (git rev-parse HEAD). Review adversarially; report only real defects. Then fix each real defect yourself, in files the package owns, committing green on ${branchOf(pkg.key)}. A defect the package cannot fix (another package's file, a question of a later stage) is escalated: write it as lines to its owner (lines/${pkg.key}-to-<taker>.md or lines/${pkg.key}-unowned.md). Fix minor defects when cheap; never leave the package red for one. Append one line per finding to ${RUN}/reviews/${pkg.key}.md (id, severity, claim, outcome, how) and commit it. End with a clean worktree and the checks the cut requires green.
Then measure: git diff --numstat <startCommit> HEAD, summing added + deleted over every file except *.md, files under any recordings/ folder, and frozen *.json tables; report it as codeAndSpecLinesChanged with the start and end commits. Ids ${idPattern}.`
  }
  const reviews = []
  let linesSinceLastReview = 0
  let firstCommit = ''
  let lastCommit = ''
  for (const lens of lenses) {
    const review = await agent(reviewPrompt(lens.text, `${pkg.id}-${lens.key === 'decisions' ? 'D' : 'C'}n`, ''), { label: `review:${pkg.id}:${lens.key}`, phase: 'Review', model: 'opus', effort: pkg.effort, schema: REVIEW_RESULT })
    if (!review) continue
    reviews.push(review)
    linesSinceLastReview += review.codeAndSpecLinesChanged
    if (!firstCommit) firstCommit = review.startCommit
    lastCommit = review.endCommit
  }
  log(`${pkg.id}: reviewed, ${reviews.flatMap((review) => review.findings).length} findings, ${linesSinceLastReview} lines of code and specs changed by the reviewers`)
  for (let round = 1; round <= MAXIMUM_RE_REVIEWS && linesSinceLastReview >= RE_REVIEW_THRESHOLD_LINES; round++) {
    const reReview = await agent(reviewPrompt(`BOTH LENSES, on the reviewers' own changes. ${lenses.map((lens) => lens.text).join(' ')}`, `${pkg.id}-R${round}-n`, `Focus on the commits ${firstCommit}..${lastCommit}, which the reviewers made (${linesSinceLastReview} lines of code and specs): regressions they introduced, fixes that do not hold, and defects in code they touched. Do not re-raise findings already escalated in reviews/${pkg.key}.md.`), { label: `re-review:${pkg.id}:r${round}`, phase: 'Fix', model: 'opus', effort: pkg.effort, schema: REVIEW_RESULT })
    if (!reReview) break
    reviews.push(reReview)
    linesSinceLastReview = reReview.codeAndSpecLinesChanged
    firstCommit = reReview.startCommit
    lastCommit = reReview.endCommit
  }
  const leftOpen = reviews.flatMap((review) => review.findings).filter((finding) => finding.outcome === 'not-fixed' && finding.severity !== 'minor')
  return { build, leftOpen }
}

async function integrate(pkg) {
  const result = await agent(`${common(pkg)}
You are the integrating step for ${pkg.id}. First, in ${worktreeOf(pkg.key)}: bring in the run's branch (git merge ${RUN_BRANCH}), fix any conflict or break in the package's own files, commit green. Then in ${RUN_ROOT} (must be clean): git merge --no-ff ${branchOf(pkg.key)} -m "Merge ${pkg.id}, ${pkg.title}". Then at ${RUN_ROOT}: bun install --frozen-lockfile, bun run typecheck, bun run lint${pkg.checks ? ', then ' + pkg.checks : ''}. If a check is red because of the merge, fix it in the package worktree, commit, and merge again. Never reset or rewrite the run's branch. Report merged, the merge commit, the checks, and any problem left.`, { label: `integrate:${pkg.id}`, phase: 'Integrate', model: 'opus', effort: 'medium', schema: INTEGRATE_RESULT })
  if (!result || !result.merged) throw new Error(`integration of ${pkg.id} failed: ${JSON.stringify(result)}`)
  log(`${pkg.id} merged: ${result.mergeCommit}`)
  return result
}

function nextStageAfter(stage) {
  const index = args.stages.indexOf(stage)
  return index >= 0 && index + 1 < args.stages.length ? args.stages[index + 1] : null
}

const CUT_RULES = (stage) => `Write the cut of stage ${stage} into packages, as cut-stage-0-1.md did for stage 1 (its section 1 still binds and is not repeated): the stage's dependency graph, each package's worktree .claude/worktrees/<stage>-<letter>, branch ${RUN_BRANCH}-<stage>-<letter>, Owns, Takes, Hands, Decisions, Done when, Tests, effort, dependsOn, and the hot files' owners of handoff section 7 for this stage. Start from the handoff's section 7 entries of stage ${stage} and its "End to end" line, decisions 174 to 183 (183: a code agent gets the next gate step's gates as its definition of done, built in 4.E), the design notes that exist for the stage, every lines/*-to-${stage}-*.md, lines/*-unowned.md and stage-*-leftovers.md: give each item addressed to this stage, or with no owner yet and touched by this stage, an owner, and list what stays for later stages with its stage. A design package whose note exists and is reviewed is not run again. A package whose handoff entry says "design" or "design, then build" and has no note yet writes its note first (<stage><letter>-<subject>.md).
MAXIMISE PARALLEL WORK (User's instruction): give each package the smallest dependsOn its files and its inputs allow, so that as many packages as possible run at the same time; packages with no dependency between them must own disjoint files (a shared hot file goes to one of them, the others hand it lines, or the file passes from one owner to the next by dependsOn). Split a large package into two where their files are disjoint and that shortens the longest chain. Gaia's packages depend only on the contract package they read, never on forge's internals. Name the package that owns the stage's "End to end" spec; it must pass at the stage's end.`

async function draftCut(stage) {
  const key = `cut-${stage}`
  return agent(`You draft the cut of stage ${stage} of forge's context pipeline run while an earlier stage is still being built.
${rulesFor(stage)}
Create the worktree if it does not exist: git -C ${MAIN} worktree add ${worktreeOf(key)} -b ${branchOf(key)} ${RUN_BRANCH}; then bun install --frozen-lockfile there; work only there (switch into it with EnterWorktree if writes are refused). ${CUT_RULES(stage)}
Write it as ${RUN}/cut-stage-${stage}.draft.md and touch no other file. The code will still change before the stage starts (the earlier stage's packages are merging); write the cut against the code and the notes as they are, and mark every claim about a file that the earlier stage may still change, so the final cut can check it fast. Commit on ${branchOf(key)}. Return under 100 words.`, { label: `draft-cut:stage-${stage}`, phase: 'Cut', model: 'opus', effort: 'high' })
}

async function finalCut(stage, draftBranchExists) {
  return agent(`You are the cutting step of forge's context pipeline run, stage ${stage}. Work in the run's worktree ${RUN_ROOT} (branch ${RUN_BRANCH}); it must be clean.
${rulesFor(stage)}
${draftBranchExists ? `A draft of this cut was written during the previous stage on branch ${branchOf('cut-' + stage)}: merge it first (git merge --no-ff ${branchOf('cut-' + stage)} -m "Merge the draft cut of stage ${stage}"), then turn ${RUN}/cut-stage-${stage}.draft.md into ${RUN}/cut-stage-${stage}.md: check each marked claim against the code as it is now, take in the previous stage's leftovers file, and remove the draft file.` : ''}
${CUT_RULES(stage)}
Write ${RUN}/cut-stage-${stage}.md (if it already exists and is committed, keep it and only bring it up to date for decision 183 and the dependency graph).
${(args.extra && args.extra[stage]) || ''}
Update the run's README "Next" and the status lines of the stage's packages. Commit on ${RUN_BRANCH} (green pre-commit). Return the packages as structured output with their dependsOn.`, { label: `cut:stage-${stage}`, phase: 'Cut', model: 'opus', effort: 'high', schema: PLAN })
}

const allReports = {}
let pendingDraft = null
for (const stage of args.stages) {
  phase('Cut')
  const draftBranchExists = pendingDraft !== null && (await pendingDraft) !== null
  pendingDraft = null
  const plan = await finalCut(stage, draftBranchExists)
  if (!plan) throw new Error(`no plan for stage ${stage}`)
  const packages = plan.packages.map((pkg) => ({ ...pkg, stage }))
  log(`stage ${stage}: ${packages.map((pkg) => `${pkg.id}${pkg.dependsOn.length ? '<-' + pkg.dependsOn.join(',') : ''}`).join(' ')}`)
  const nextStage = nextStageAfter(stage)
  if (nextStage) pendingDraft = draftCut(nextStage)

  const mergedSignals = {}
  for (const pkg of packages) {
    let resolveMerged
    const merged = new Promise((resolve) => { resolveMerged = resolve })
    mergedSignals[pkg.id] = { merged, resolveMerged }
  }
  let mergeQueue = Promise.resolve()
  const report = {}
  await parallel(packages.map((pkg) => async () => {
    for (const dependency of pkg.dependsOn) {
      if (mergedSignals[dependency]) await mergedSignals[dependency].merged
    }
    if (pkg.note) await design(pkg)
    const built = pkg.designOnly ? { build: { summary: 'design note only', leftOpen: [] }, leftOpen: [] } : await buildAndReview(pkg)
    const integration = await (mergeQueue = mergeQueue.then(() => integrate(pkg)))
    report[pkg.id] = { summary: built.build.summary, leftOpen: [...(built.build.leftOpen || []), ...built.leftOpen.map((finding) => `${finding.id} ${finding.severity}: ${finding.claim}`)], integration }
    mergedSignals[pkg.id].resolveMerged()
  }))
  const missing = packages.filter((pkg) => !report[pkg.id]).map((pkg) => pkg.id)
  if (missing.length) throw new Error(`stage ${stage}: packages not merged: ${missing.join(', ')}`)

  phase('Stage end')
  const end = await agent(`You are the closing step of stage ${stage} of forge's context pipeline run, in ${RUN_ROOT} (branch ${RUN_BRANCH}).
${rulesFor(stage)}
At ${RUN_ROOT}: bun install --frozen-lockfile; bun run verify (must be 19 of 19 green); then cd apps/forge && bun run verify:integration (User asked that it be run without asking). If anything is red, find the cause and fix it, in the owning package's worktree when the file is a package's (commit there, merge again with --no-ff) or directly on the run's branch for a small fix of a rule file or doc; repeat until green. Then write ${RUN}/stage-${stage}-leftovers.md: what the packages left open (below), each with the stage that owns it, and the checks' results; update the README "Next"; commit. Return a summary under 300 words with the checks' results.
Packages' left-open items: ${JSON.stringify(Object.fromEntries(Object.entries(report).map(([id, entry]) => [id, entry.leftOpen])), null, 1)}`, { label: `stage-end:${stage}`, phase: 'Stage end', model: 'opus', effort: 'medium' })
  allReports[stage] = { plan: plan.summary, report, end }
}
return allReports

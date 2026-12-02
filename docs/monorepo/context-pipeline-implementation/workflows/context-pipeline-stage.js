export const meta = {
  name: 'context-pipeline-stage',
  description: 'Cut one stage of the context pipeline into packages, design and build each in its worktree with adversarial review, merge in order, and verify the stage',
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
const STAGE = args.stage

function worktreeOf(key) { return `${MAIN}/.claude/worktrees/${key}` }
function branchOf(key) { return `${RUN_BRANCH}-${key}` }

const RULES = `
Documents, in order of authority: docs/monorepo/context-pipeline.md section 2 (decisions 1 to 182, the final word); apps/gaia/docs/design/pipeline.md with dark-mapping.md; older docs; the code. The map: docs/monorepo/context-pipeline-handoff.md (sections 3 to 8; section 7 holds the stages and packages and the hot files' owner table). The run's folder ${RUN}/: README.md, the design notes (*.md named for a package, e.g. 1A-pipeline-record.md, 2A-storage-and-artifacts.md, 0C-frozen-table-plan.md, 1H-...), the cuts (cut-stage-0-1.md: its section 1 "How every package runs" binds every stage: worktrees, branches, lines, "Every commit is green", "Add beside, remove last", recordings one at a time; and cut-stage-${STAGE}.md for this stage), run-readings.md, stage-*-leftovers.md, lines/ (lines between packages; *-unowned.md), reviews/. Rules: CLAUDE.md, .claude/rules/forge.md, gaia.md, skills.md, design-system.md (+ the library's CONSTITUTION.md), flint.md, ~/coding-conventions-new.md: read them before changing code.
Hard rules: never run a forge verb against a real home; never read or write ~/.forge-monitor or ~/.gaia; never run init/update/clear here; never push; never commit to main; never --no-verify; never a bare git stash. One plain subject line per commit as a person would write it, no AI attribution. The pre-commit hook runs bun run lint and bun run typecheck at the root; every commit must pass it. Never change a package.json to make a check pass. Full descriptive names, no abbreviations; comments one or two lines, none naming a ticket, decision, question, plan section or artboard. New agent prompts, skills, briefs and templates are written in ASD-STE100. A change that makes a rule untrue updates the rule file in the same change.
User has said: no more questions, just build, finish the full job. Where a question of behaviour comes up that no decision settles, build Claude's recommendation, record it in ${RUN}/run-readings.md (package, question, options, reading built, why), and go on.`

function common(pkg) {
  const wt = worktreeOf(pkg.key), br = branchOf(pkg.key)
  return `
You work on forge's context pipeline run, stage ${STAGE}, package ${pkg.id}, in the git worktree ${wt} (branch ${br}). Work only there; every path is relative to it. If your tools refuse writes outside the session's first worktree, switch into ${wt} with EnterWorktree. The run's branch is ${RUN_BRANCH} (worktree ${RUN_ROOT}); do not change that worktree unless your task says so.
${RULES}
REQUIRED FIRST READ, whatever your role (builder, reviewer, fixer, integrator): open ~/coding-conventions-new.md with the Read tool and read it in full before you read or change any code, and hold every line you write or judge to it. A summary in this prompt does not replace it.
Change only the files your package owns (cut-stage-${STAGE}.md, your entry); what you need in another package's file goes as lines in ${RUN}/lines/${pkg.key}-to-<taker>.md; an unowned file goes in ${RUN}/lines/${pkg.key}-unowned.md with a proposed owner, unless the cut lets you take it. Read every lines/*-to-${pkg.key}.md and apply it. Recordings are taken only at the end of your work.
Verify with the workspace's own scripts: bun run verify:forge / verify:gaia at the root, bun run typecheck and bun test <files> in the app; the cut names which specs, if any, may be red at your point; everything else must be green.`
}

const PLAN = {
  type: 'object',
  properties: {
    groups: {
      type: 'array',
      description: 'groups run one after another; packages of one group in parallel worktrees; merged after the group in mergeOrder',
      items: {
        type: 'object',
        properties: {
          packages: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'e.g. 2.B' },
                key: { type: 'string', description: 'worktree key, e.g. 2-B' },
                title: { type: 'string' },
                effort: { type: 'string', enum: ['medium', 'high'] },
                note: { type: 'string', description: 'design note file name if the package writes a design note first; empty otherwise' },
                designOnly: { type: 'boolean' },
                designTask: { type: 'string' },
                task: { type: 'string', description: 'what to build, pointing at the cut entry' },
                checks: { type: 'string', description: 'checks after its merge beyond typecheck and lint, e.g. bun run verify:forge' },
              },
              required: ['id', 'key', 'title', 'effort', 'note', 'designOnly', 'designTask', 'task', 'checks'],
            },
          },
          mergeOrder: { type: 'array', items: { type: 'string' } },
        },
        required: ['packages', 'mergeOrder'],
      },
    },
    summary: { type: 'string' },
  },
  required: ['groups', 'summary'],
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

phase('Cut')
const plan = await agent(`You are the cutting step of forge's context pipeline run, stage ${STAGE}. Work in the run's worktree ${RUN_ROOT} (branch ${RUN_BRANCH}).
${RULES}
Write ${RUN}/cut-stage-${STAGE}.md: the cut of stage ${STAGE} into packages, as cut-stage-0-1.md did for stage 1 (read it: section 1 still binds and is not repeated; give the stage's order, each package's worktree .claude/worktrees/<stage>-<letter>, branch ${RUN_BRANCH}-<stage>-<letter>, Owns, Takes, Hands, Decisions, Done when, Tests, effort, and the hot files' owners of handoff section 7 for this stage). Start from the handoff's section 7 entries of stage ${STAGE} and its "End to end" line, and correct them against the code as it is now on the run's branch (stages before ${STAGE} are merged: read git log --first-parent and the run's README) and against decisions 174 to 182. Read every lines/*-to-${STAGE}-*.md and lines/*-unowned.md and every stage-*-leftovers.md: give each item addressed to this stage, or with no owner yet and touched by this stage, an owner here, and list items that stay for later stages with their stage. Design packages that are already done (a note exists and is reviewed) are not run again. Each package whose handoff entry says "design" or "design, then build" writes its note first (note file <stage><letter>-<subject>.md), reviewed adversarially by the workflow. Keep groups so that two packages of a group never own the same file; prefer few groups. Say in the cut which package owns the stage's "End to end" spec and that its spec must pass at the stage's end.
${args.extra || ''}
Update the run's README "Next" and the status lines of the stage's packages. Commit the cut and README on ${RUN_BRANCH} (green pre-commit). Then return the plan as structured output: groups in order, each with its packages (task pointing to the cut entry; effort as the handoff marks; note set and designOnly true for a design-only package; checks after merge) and mergeOrder.`, { label: `cut:stage-${STAGE}`, phase: 'Cut', model: 'opus', effort: 'high', schema: PLAN })
if (!plan) throw new Error('no plan')
log(`stage ${STAGE}: ${plan.groups.map(g => g.packages.map(p => p.id).join('+')).join(' -> ')}`)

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
Read your entry in ${RUN}/cut-stage-${STAGE}.md and in the handoff's section 7, the design note(s) it follows, and every lines file addressed to you before writing code. Meet its "Done when". Commit in sensible green steps. Update the run's README.md status line of ${pkg.id}. Finish with a clean worktree.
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

const report = {}
for (const group of plan.groups) {
  const built = await parallel(group.packages.map(pkg => async () => {
    if (pkg.note) await design(pkg)
    if (pkg.designOnly) return { pkg, built: { build: { summary: 'design note only', leftOpen: [] }, leftOpen: [] } }
    return { pkg, built: await buildAndReview(pkg) }
  }))
  for (const id of group.mergeOrder) {
    const entry = built.filter(Boolean).find(b => b.pkg.id === id)
    if (!entry) throw new Error(`package ${id} has no result`)
    const integration = await integrate(entry.pkg)
    report[id] = { summary: entry.built.build.summary, leftOpen: [...(entry.built.build.leftOpen || []), ...entry.built.leftOpen.map(f => `${f.id} ${f.severity}: ${f.claim}`)], integration }
  }
}

phase('Stage end')
const end = await agent(`You are the closing step of stage ${STAGE} of forge's context pipeline run, in ${RUN_ROOT} (branch ${RUN_BRANCH}).
${RULES}
At ${RUN_ROOT}: bun install --frozen-lockfile; bun run verify (must be 19 of 19 green); then cd apps/forge && bun run verify:integration (User asked that it be run without asking). If anything is red, find the cause and fix it, in the owning package's worktree when the file is a package's (commit there, merge again with --no-ff) or directly on the run's branch for a small fix of a rule file or doc; repeat until green. Then write ${RUN}/stage-${STAGE}-leftovers.md: what the packages left open (below), each with the stage that owns it, and the checks' results; update the README "Next" to stage ${Number(STAGE) + 1 === 7 ? 8 : Number(STAGE) + 1}; commit. Return a summary under 300 words with the checks' results.
Packages' left-open items: ${JSON.stringify(Object.fromEntries(Object.entries(report).map(([k, v]) => [k, v.leftOpen])), null, 1)}`, { label: `stage-end:${STAGE}`, phase: 'Stage end', model: 'opus', effort: 'medium' })
return { plan: plan.summary, report, end }

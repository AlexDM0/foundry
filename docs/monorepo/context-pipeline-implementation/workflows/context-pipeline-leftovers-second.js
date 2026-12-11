export const meta = {
  name: 'context-pipeline-leftovers-second',
  description: "Second leftovers round: stage-9-leftovers.md items 26, 27, the rest of 13 and 14, and 28, with fixing reviewers, merged as dependencies allow, then verify and close",
  phases: [{ title: 'Build' }, { title: 'Review' }, { title: 'Integrate' }, { title: 'Close' }],
}
const MAIN = '/Users/alexdemulder/development/forge'
const RUN_ROOT = MAIN + '/.claude/worktrees/forge-context-pipeline-eb2941'
const RUN_BRANCH = 'claude/forge-context-pipeline-eb2941'
const RUN = 'docs/monorepo/context-pipeline-implementation'
const wt = (k) => `${MAIN}/.claude/worktrees/${k}`
const br = (k) => `${RUN_BRANCH}-${k}`
const RULES = `
This is the second leftovers round after forge's context pipeline run; the first round's state of each item is in stage-9-leftovers.md. The list is ${RUN}/stage-9-leftovers.md (items by number). Documents, in order of authority: docs/monorepo/context-pipeline.md section 2 (decisions 1 to 183); apps/gaia/docs/design/pipeline.md with dark-mapping.md; older docs; the code. Also: ${RUN}/continuation.md, cut-stage-0-1.md section 1 (how a package runs), the earlier cuts and leftovers files and lines/ files the items cite, run-readings.md. Rules: CLAUDE.md, .claude/rules/*.md.
REQUIRED FIRST READ: open ~/coding-conventions-new.md with the Read tool and read it in full before you read or change code.
Hard rules: never run a forge verb against a real home; never touch ~/.forge-monitor or ~/.gaia; recordings only through the scratch forge and the app's record scripts; never push; never commit to main; never --no-verify; never a bare git stash. One plain subject line per commit, no AI attribution. The pre-commit hook runs lint and typecheck at the root; every commit must pass it. Never change a package.json to pass a check. Full descriptive names; comments one or two lines, none naming a ticket, decision, plan section or artboard. A change that makes a rule untrue updates its rule file in the same change. INSTALL_VERSION rises when an installed file or a command it names changes. Evidence goes in ${MAIN}/.claude/.evidence/leftovers-<key>/.
Packages of this round run in parallel worktrees. Hot files and their one owner in this round: Board.ts, Playbook.ts, the approval of the code and the merge candidates -> M-26; the Airlock's merged tree run, its gate run manifest and verdict formats -> M-27; DrivePassHarness.ts, the end to end specs, RecordedGitAnswers and every recording -> M-E; .readme-graphics, docs/images and the root README -> M-28. What you need in another package's file you write as lines in ${RUN}/lines/<your key>-to-<taker key>.md; the taker applies lines addressed to it when it starts or before its merge.
User has said: no questions. A behaviour no decision settles gets Claude's recommendation, recorded in run-readings.md under "Leftovers"; an item that cannot be done (it needs User, a real home or an outside system) is left with its reason.`
const BUILD = { type: 'object', properties: { summary: { type: 'string' }, items: { type: 'array', items: { type: 'object', properties: { item: { type: 'string' }, state: { type: 'string', enum: ['done', 'partly', 'not-done'] }, note: { type: 'string' } }, required: ['item', 'state', 'note'] } } }, required: ['summary', 'items'] }
const REVIEW = { type: 'object', properties: { findings: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, severity: { type: 'string', enum: ['blocking', 'major', 'minor'] }, claim: { type: 'string' }, outcome: { type: 'string', enum: ['fixed', 'escalated', 'not-fixed'] } }, required: ['id', 'severity', 'claim', 'outcome'] } }, startCommit: { type: 'string' }, endCommit: { type: 'string' }, codeAndSpecLinesChanged: { type: 'number' } }, required: ['findings', 'startCommit', 'endCommit', 'codeAndSpecLinesChanged'] }
const INTEGRATE = { type: 'object', properties: { merged: { type: 'boolean' }, mergeCommit: { type: 'string' }, checks: { type: 'string' } }, required: ['merged', 'mergeCommit', 'checks'] }

const PACKAGES = [
  { key: 'M-26', effort: 'high', after: [], checks: 'bun run verify:forge', task: 'Item 26, a behaviour bug L-E found: a second ticket waiting at Approve the code never starts its review. Reproduce it first in a failing spec from what lines/L-E-*.md and stage-9-leftovers.md say, find the cause, fix it against decisions [128] to [130], [158] to [163], [168] and [182], and hold it with the spec, including a third ticket and the merge order [22].' },
  { key: 'M-27', effort: 'high', after: [], checks: 'bun run verify:forge, and from apps/forge the frozen route spec cli/hephaestus/HephaestusBuildJob.frozenRoute.spec.ts', task: 'Item 27 (the rest of item 10): the Airlock merged tree run names each gate by its gate id, as a job\'s run now does: its manifest and step verdict formats raised, ingestion and writer, the older format refused, specs that show a gate renamed by a later version keeps its id.' },
  { key: 'M-E', effort: 'high', after: ['M-26', 'M-27'], checks: 'bun run verify, then cd apps/forge && bun run verify:integration', task: 'The rest of items 13 and 14, as stage-9-leftovers.md and lines/L-E-*.md and lines/9-N-unowned.md describe them: the ticket-artifacts recording (madeFrom, madeBy) taken from a scratch forge driven past a run; each end to end case not yet built (the after-the-merge hooks on a track board, the approval of the code cases including two tickets at Approve the code now that M-26 fixed it, the reviewer\'s own fix and the bring-up in the closing walk, a constitution changed between launch and resume, 9.J\'s second ticket and crash case), each with its own flow stages in RecordedGitAnswers.integration.spec.ts. Recordings one at a time, through the scratch forge only.' },
  { key: 'M-28', effort: 'medium', after: [], checks: 'bun run verify', task: 'Item 28: the root README\'s Kanban panel shows a Drafts group that no longer exists. Re-render the README panels with the repository\'s own scripts in .readme-graphics (a board screen needs a live mount: through a scratch forge with its own scratch home, never the real home or ~/.forge-monitor or ~/.gaia), check each panel by eye against the current Gaia, and update the README text where it describes what changed.' },
]

function head(pkg) { return `You work on package ${pkg.key} of the leftovers round, in the git worktree ${wt(pkg.key)} (branch ${br(pkg.key)}); every path is relative to it. If writes are refused outside the session's first worktree, switch into it with EnterWorktree. Do not change ${RUN_ROOT} unless your task says so.\n${RULES}` }

async function runPackage(pkg) {
  const build = await agent(`${head(pkg)}
Create the worktree from the run's branch as it is now if it does not exist: git -C ${MAIN} worktree add ${wt(pkg.key)} -b ${br(pkg.key)} ${RUN_BRANCH}; then bun install --frozen-lockfile there. If it exists, git merge ${RUN_BRANCH} first.
Apply every lines/*-to-${pkg.key}.md. Then build: ${pkg.task}
Each item gets specs that state its claim. Commit in green steps. End with a clean worktree and ${pkg.checks} green. Return each item with its state.`, { label: `build:${pkg.key}`, phase: 'Build', model: 'opus', effort: pkg.effort, schema: BUILD })
  if (!build) throw new Error(`build of ${pkg.key} returned nothing`)
  const lenses = [
    ['decisions', `THE ITEMS AND THE DECISIONS: the diff (git diff ${RUN_BRANCH}...HEAD) against the items of stage-9-leftovers.md it takes, the sources they cite, decisions [1]-[183] and the specification. An item claimed done that is not; behaviour against a decision; a file changed that another package of this round owns.`],
    ['code', `THE CODE AND THE RULES: the diff against CLAUDE.md, .claude/rules/*.md and ~/coding-conventions-new.md section by section (cite the section of each convention finding), and correctness: run typecheck, lint and ${pkg.checks} yourself. Bugs, vacuous specs, verdict-not-throw, ingestion/writer split, older formats refused, recordings stamped authored, security of anything that opens paths, runs processes or loads pages.`],
  ]
  let changed = 0, first = '', last = ''
  const findings = []
  for (const [key, lens] of lenses) {
    const review = await agent(`${head(pkg)}
You review package ${pkg.key} and fix what you find. Lens: ${lens}
Record the start commit first. Report only real defects; fix each in the package's files, committing green; what the package cannot fix goes as lines to its owner. Append one line per finding to ${RUN}/reviews/${pkg.key}.md and commit it. End clean with ${pkg.checks} green. Measure git diff --numstat <start> HEAD over every file except *.md, recordings/ and frozen *.json: codeAndSpecLinesChanged. Ids ${pkg.key}-${key === 'decisions' ? 'D' : 'C'}n.`, { label: `review:${pkg.key}:${key}`, phase: 'Review', model: 'opus', effort: pkg.effort, schema: REVIEW })
    if (!review) continue
    findings.push(...review.findings)
    changed += review.codeAndSpecLinesChanged
    if (!first) first = review.startCommit
    last = review.endCommit
  }
  if (changed >= 200) {
    const reReview = await agent(`${head(pkg)}
Re-review ${pkg.key} on both lenses and fix what you find, focused on the reviewers' commits ${first}..${last} (${changed} lines): regressions, fixes that do not hold. Do not re-raise escalated findings. Commit green, append to reviews/${pkg.key}.md, end clean with ${pkg.checks} green, measure codeAndSpecLinesChanged. Ids ${pkg.key}-R1-n.`, { label: `re-review:${pkg.key}`, phase: 'Review', model: 'opus', effort: pkg.effort, schema: REVIEW })
    if (reReview) findings.push(...reReview.findings)
  }
  return { build, open: findings.filter((finding) => finding.outcome !== 'fixed').map((finding) => `${finding.id} ${finding.severity} ${finding.outcome}: ${finding.claim}`) }
}

async function integrate(pkg) {
  const result = await agent(`${head(pkg)}
You are the integrating step for ${pkg.key}. In ${wt(pkg.key)}: apply any lines/*-to-${pkg.key}.md written since it was built, git merge ${RUN_BRANCH}, fix any conflict or break in the package's files, commit green. Then in ${RUN_ROOT} (must be clean): git merge --no-ff ${br(pkg.key)} -m "Merge ${pkg.key} of the leftovers round". Then at ${RUN_ROOT}: bun install --frozen-lockfile, bun run typecheck, bun run lint, then ${pkg.checks}. If red because of the merge, fix in the package worktree, commit, merge again. Never reset or rewrite the run's branch.`, { label: `integrate:${pkg.key}`, phase: 'Integrate', model: 'opus', effort: 'medium', schema: INTEGRATE })
  if (!result || !result.merged) throw new Error(`integration of ${pkg.key} failed: ${JSON.stringify(result)}`)
  log(`${pkg.key} merged: ${result.mergeCommit}`)
  return result
}

const signals = {}
for (const pkg of PACKAGES) { let resolve; signals[pkg.key] = { merged: new Promise((r) => { resolve = r }), resolve } }
let mergeQueue = Promise.resolve()
const report = {}
await parallel(PACKAGES.map((pkg) => async () => {
  for (const dependency of pkg.after) await signals[dependency].merged
  const built = await runPackage(pkg)
  const integration = await (mergeQueue = mergeQueue.then(() => integrate(pkg)))
  report[pkg.key] = { items: built.build.items, open: built.open, merge: integration.mergeCommit }
  signals[pkg.key].resolve()
}))
const missing = PACKAGES.filter((pkg) => !report[pkg.key]).map((pkg) => pkg.key)

phase('Close')
const close = await agent(`You close the leftovers round, in ${RUN_ROOT} (branch ${RUN_BRANCH}).
${RULES}
${missing.length ? `These packages did not merge: ${missing.join(', ')}; say so.` : ''}
At ${RUN_ROOT}: bun install --frozen-lockfile; bun run verify (19 of 19 green); then cd apps/forge && bun run verify:integration. If red, fix it (in the owning package's worktree, merged again with --no-ff, or on the run's branch for a doc) until green. Then update ${RUN}/stage-9-leftovers.md: mark items 13, 14, 26, 27 and 28 done, partly done or still open with its reason (item 15 stays the owner's gate G1), from the packages' reports below; update continuation.md and the README to say the second leftovers round is done and what remains; commit. Return a summary under 300 words: per item its state, and the checks' results.
Reports: ${JSON.stringify(report, null, 1)}`, { label: 'close', phase: 'Close', model: 'opus', effort: 'medium' })
return { report, missing, close }

export const meta = {
  name: 'context-pipeline-leftovers-third',
  description: "Third leftovers round: the rest of item 14's end to end cases and item 26's last case, in parallel packages with fixing reviewers, merged one at a time with the git recording retaken, then verify and close",
  phases: [{ title: 'Build' }, { title: 'Review' }, { title: 'Integrate' }, { title: 'Close' }],
}
const MAIN = '/Users/alexdemulder/development/forge'
const RUN_ROOT = MAIN + '/.claude/worktrees/forge-context-pipeline-eb2941'
const RUN_BRANCH = 'claude/forge-context-pipeline-eb2941'
const RUN = 'docs/monorepo/context-pipeline-implementation'
const wt = (k) => `${MAIN}/.claude/worktrees/${k}`
const br = (k) => `${RUN_BRANCH}-${k}`
const RULES = `
This is the third leftovers round after forge's context pipeline run; the first round's state of each item is in stage-9-leftovers.md. The list is ${RUN}/stage-9-leftovers.md (items by number). Documents, in order of authority: docs/monorepo/context-pipeline.md section 2 (decisions 1 to 183); apps/gaia/docs/design/pipeline.md with dark-mapping.md; older docs; the code. Also: ${RUN}/continuation.md, cut-stage-0-1.md section 1 (how a package runs), the earlier cuts and leftovers files and lines/ files the items cite, run-readings.md. Rules: CLAUDE.md, .claude/rules/*.md.
REQUIRED FIRST READ: open ~/coding-conventions-new.md with the Read tool and read it in full before you read or change code.
Hard rules: never run a forge verb against a real home; never touch ~/.forge-monitor or ~/.gaia; recordings only through the scratch forge and the app's record scripts; never push; never commit to main; never --no-verify; never a bare git stash. One plain subject line per commit, no AI attribution. The pre-commit hook runs lint and typecheck at the root; every commit must pass it. Never change a package.json to pass a check. Full descriptive names; comments one or two lines, none naming a ticket, decision, plan section or artboard. A change that makes a rule untrue updates its rule file in the same change. INSTALL_VERSION rises when an installed file or a command it names changes. Evidence goes in ${MAIN}/.claude/.evidence/leftovers-<key>/.
Packages of this round run in parallel worktrees and all add recorded flow stages. Shared files: apps/forge/src/testing/RecordedGitFlow.ts, RecordedGitAnswers.integration.spec.ts and the git recording (src__lib__git__GitProcess.ts.json under the recordings folder). Each package adds its stages and cases in a block of its own (named for its cases, never editing another package's block), and records them in its own worktree with cd apps/forge && bun run record src/lib/git/GitProcess.ts. Each case's spec goes in a spec file of its own (for example HephaestusDrivePass.<case>.spec.ts). What you need in another package's file you write as lines in ${RUN}/lines/<your key>-to-<taker key>.md; the taker applies lines addressed to it when it starts or before its merge.
User has said: no questions. A behaviour no decision settles gets Claude's recommendation, recorded in run-readings.md under "Leftovers"; an item that cannot be done (it needs User, a real home or an outside system) is left with its reason.`
const BUILD = { type: 'object', properties: { summary: { type: 'string' }, items: { type: 'array', items: { type: 'object', properties: { item: { type: 'string' }, state: { type: 'string', enum: ['done', 'partly', 'not-done'] }, note: { type: 'string' } }, required: ['item', 'state', 'note'] } } }, required: ['summary', 'items'] }
const REVIEW = { type: 'object', properties: { findings: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, severity: { type: 'string', enum: ['blocking', 'major', 'minor'] }, claim: { type: 'string' }, outcome: { type: 'string', enum: ['fixed', 'escalated', 'not-fixed'] } }, required: ['id', 'severity', 'claim', 'outcome'] } }, startCommit: { type: 'string' }, endCommit: { type: 'string' }, codeAndSpecLinesChanged: { type: 'number' } }, required: ['findings', 'startCommit', 'endCommit', 'codeAndSpecLinesChanged'] }
const INTEGRATE = { type: 'object', properties: { merged: { type: 'boolean' }, mergeCommit: { type: 'string' }, checks: { type: 'string' } }, required: ['merged', 'mergeCommit', 'checks'] }

const PACKAGES = [
  { key: 'N-A', effort: 'high', after: [], checks: 'bun run verify:forge', task: 'Item 14, the hook cases: the hooks after the merge on a track board (a track branch in the recorded flow; the hooks run when the track merges to main, decision 163 D5), the agent hook\'s no on the next version of what it reads, and "May change the code" (the hook works in the ticket\'s worktree and its commits pass the gates again, decision 116). Each end to end on its own recorded flow stages.' },
  { key: 'N-B', effort: 'high', after: [], checks: 'bun run verify:forge', task: 'Item 14, the approval of the code\'s other cases: a person\'s own commit accepted at the approval, three reviews with one asked again after the merge (decision 130), resolvedFiles, the crash rows, landing after a new sign-off where main moved (decision 160); and item 26\'s last case: a ticket behind the main line at Approve the code (record a rev-list --count answer above zero), with User\'s own merge of main noticed. Each end to end on its own recorded flow stages.' },
  { key: 'N-C', effort: 'high', after: [], checks: 'bun run verify:forge', task: 'Item 14, the closing walk: the reviewer\'s own fix after a review that does not hold (decision 147) and the bring-up before the approval (decisions 129, 161) on the landed constitution; and a constitution changed between a session\'s launch and its resume (lines/9-N-unowned.md item 6). Each end to end on its own recorded flow stages.' },
  { key: 'N-D', effort: 'medium', after: [], checks: 'bun run verify:forge', task: 'Item 14, 9.J\'s crash case in CrashMatrix.spec.ts: add the builder\'s commit flow to that harness so a session row can stand in gating, then the row that crashes there and recovers on the ticket\'s version.' },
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
You are the integrating step for ${pkg.key}. In ${wt(pkg.key)}: apply any lines/*-to-${pkg.key}.md written since it was built, git merge ${RUN_BRANCH}, fix any conflict or break in the package's files, commit green. Then in ${RUN_ROOT} (must be clean): git merge --no-ff ${br(pkg.key)} -m "Merge ${pkg.key} of the leftovers round". Then at ${RUN_ROOT}: bun install --frozen-lockfile, bun run typecheck, bun run lint, then ${pkg.checks}. If the merge conflicts in RecordedGitFlow.ts or RecordedGitAnswers.integration.spec.ts, keep both sides' blocks; if it conflicts in the git recording, take the run's branch's side and retake the recording in the package worktree (cd apps/forge && bun run record src/lib/git/GitProcess.ts) so it holds every package's stages, then commit. If red because of the merge, fix in the package worktree, commit, merge again. Never reset or rewrite the run's branch.`, { label: `integrate:${pkg.key}`, phase: 'Integrate', model: 'opus', effort: 'medium', schema: INTEGRATE })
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
At ${RUN_ROOT}: bun install --frozen-lockfile; bun run verify (19 of 19 green); then cd apps/forge && bun run verify:integration. If red, fix it (in the owning package's worktree, merged again with --no-ff, or on the run's branch for a doc) until green. Then update ${RUN}/stage-9-leftovers.md: mark item 14 and item 26's last case done, partly done or still open with its reason (item 15 stays the owner's gate G1), from the packages' reports below; update continuation.md and the README to say the third leftovers round is done and what remains; commit. Return a summary under 300 words: per item its state, and the checks' results.
Reports: ${JSON.stringify(report, null, 1)}`, { label: 'close', phase: 'Close', model: 'opus', effort: 'medium' })
return { report, missing, close }

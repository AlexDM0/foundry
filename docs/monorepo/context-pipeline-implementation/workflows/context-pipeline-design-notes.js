export const meta = {
  name: 'context-pipeline-design-ahead',
  description: 'Write and adversarially review the design notes of 3.A, 5.G, 5.H and 6.A ahead of their stages',
  phases: [{ title: 'Design' }, { title: 'Review' }, { title: 'Answer' }],
}
const WT = '/Users/alexdemulder/development/forge/.claude/worktrees/design-ahead'
const BR = 'claude/forge-context-pipeline-eb2941-design-ahead'
const RUN = 'docs/monorepo/context-pipeline-implementation'
const COMMON = `
You work on forge's context pipeline run in the git worktree ${WT} (branch ${BR}); every path is relative to it. If your tools refuse writes there, switch into it with EnterWorktree. Stage 2 is being built in other worktrees at the same time; this worktree holds the run's branch as of the end of stage 1, and you write only design notes.
Documents, in order of authority: docs/monorepo/context-pipeline.md section 2 (decisions 1 to 182, the final word); apps/gaia/docs/design/pipeline.md with dark-mapping.md; older docs; the code. The map: docs/monorepo/context-pipeline-handoff.md (sections 3 to 8; section 7 holds the packages). The run's folder ${RUN}/: README.md, the notes 1A-pipeline-record.md and 2A-storage-and-artifacts.md (stage 2 builds 2.A's design now: design against it, not against today's ticket file), cut-stage-0-1.md section 1, run-readings.md, stage-1-leftovers.md, owner-questions.md. Rules: CLAUDE.md, .claude/rules/*.md, ~/coding-conventions-new.md.
Hard rules: never run a forge verb, never touch ~/.forge-monitor or ~/.gaia, never push, never --no-verify, never a bare git stash. Change only your own note file and its own Review section. Do not touch README.md (the stage's cut updates it). Commit on ${BR} only, one plain subject line, no AI attribution; the pre-commit hook runs lint and typecheck at the root.
User has said: no more questions. A behaviour no decision settles gets Claude's recommendation, written in the note under "Readings the run builds" (question, options, reading, why) so the stage's cut can carry it into run-readings.md.`
const NOTES = [
  { id: '3.A', file: '3A-hook-point-state.md', effort: 'high', task: 'The handoff\'s 3.A entry (section 7, stage 3) in full: one state for a ticket at a hook point, and the list of every path that starts a phase, queues a merge, resumes, parks or lands, each with where it checks the state, made by the search the entry prescribes over the shipping files of apps/forge as they are now (after 0.E and stage 1), with the commands and counts. Also what 3.B builds from it.' },
  { id: '5.G', file: '5G-approval-of-the-code.md', effort: 'high', task: 'The handoff\'s 5.G entry (stage 5) in full: the approval of the code [128] to [130], [158] to [163], [168]; the bring-up before it [129], [161], [162]; asked again after the merge [130], [160]; the notes code-approval-notes-N.md [128], [137], [138] through 2.A\'s port; the open point of handoff section 9 about [161] (is the branch reset when a bring-up is abandoned): give Claude\'s recommendation as a reading the run builds.' },
  { id: '5.H', file: '5H-commits-of-a-ticket.md', effort: 'high', task: 'The handoff\'s 5.H entry (stage 5) in full: the commits of a ticket [131], [166], the entries of meta.json for each run of a step that can change the code (2.A section 5.4 leaves room), the refs that keep recorded commits reachable under a local namespace never pushed, B17 and B19 as the run\'s own, [133], [135], [137], [138].' },
  { id: '6.A', file: '6A-instructions.md', effort: 'medium', task: 'The handoff\'s 6.A entry (stage 6) in full: forge\'s default instructions under .forge/agents/<name>.md [85], a board\'s copies under forge/agents/ with their origin [83], a hook\'s own instructions forge/agents/<hookId>.md, the six agents of [142], the constitution as context [87], the move from <data>/briefs/defaults/, INSTALL_VERSION and the install recording, and decisions 177 to 179.' },
]
const FINDINGS = { type: 'object', properties: { findings: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, severity: { type: 'string', enum: ['blocking', 'major', 'minor'] }, claim: { type: 'string' }, evidence: { type: 'string' }, proposedFix: { type: 'string' } }, required: ['id', 'severity', 'claim', 'evidence', 'proposedFix'] } } }, required: ['findings'] }

const results = await pipeline(NOTES,
  n => agent(`${COMMON}\nWrite the design note of ${n.id} as ${RUN}/${n.file}. ${n.task} Name the stage packages that build each part. Commit the note. Return a summary under 150 words.`, { label: `design:${n.id}`, phase: 'Design', model: 'opus', effort: n.effort }),
  async (summary, n) => {
    const reviews = await parallel([
      'THE DECISIONS AND THE SPECIFICATION: every decision of section 2 that touches it, 174 to 182 included, the handoff entry\'s Goal and Done when, the spec sections it maps',
      'THE CODE AND THE RULES: the files, functions and paths it names exist on this branch and are described right; a search it claims complete really is (repeat it); architecture specs it would break; owners per handoff section 7',
    ].map((lens, i) => () => agent(`${COMMON}\nYou are an adversarial reviewer of ${RUN}/${n.file}. Lens: ${lens}. Report only real defects with evidence. Ids ${n.id}-N${i}-n. Change nothing.`, { label: `review:${n.id}:${i}`, phase: 'Review', model: 'opus', effort: n.effort, schema: FINDINGS })))
    const findings = reviews.filter(Boolean).flatMap(r => r.findings)
    if (!findings.length) return { id: n.id, summary, findings: 0 }
    const answer = await agent(`${COMMON}\nAnswer every review finding on ${RUN}/${n.file}: verify it; fix the note where right; say plainly why where wrong; record each in a "Review" section at the note's end; commit. Return under 150 words. Findings: ${JSON.stringify(findings, null, 1)}`, { label: `answer:${n.id}`, phase: 'Answer', model: 'opus', effort: n.effort })
    return { id: n.id, summary, findings: findings.length, answer }
  })
return results

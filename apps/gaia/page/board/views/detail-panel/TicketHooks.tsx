/**
 * The ticket form's hook points: each one with hooks, passed, waited at or ahead, and at the one it waits at each hook's standing, its runs
 * with how each ended, and User's moves by hand with why.
 */
import { MonoId, Stamp, Text } from '../../../lib/design-system/DesignSystemInterface.ts';

import type { HookPointGroupModel, TicketHookRowModel } from './TicketHooksModel.ts';

function HookRow({ hook }: { readonly hook: TicketHookRowModel }) {
  return (
    <li>
      <div className="board-detail-hook-head">
        <Text bold>{hook.name}</Text>
        {hook.standingText === null ? null : <Text muted>{hook.standingText}</Text>}
      </div>
      {hook.runs.length === 0 ? null : (
        <ul className="board-detail-hook-runs" aria-label={`Runs of ${hook.name}`}>
          {hook.runs.map((run) => (
            <li key={run.jobId}>
              <MonoId text={run.jobId} />
              {` · ${run.outcomeText} · `}
              <Stamp shortText={run.launched.shortText} fullText={run.launched.fullText} />
              {run.causeText === null ? null : `: ${run.causeText}`}
              {run.findings.length === 0 ? null : (
                <ul className="board-detail-hook-findings">
                  {run.findings.map((finding, index) => <li key={`${String(index)}:${finding}`}>{finding}</li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {hook.moves.length === 0 ? null : (
        <ul className="board-detail-hook-runs" aria-label={`Moves by hand on ${hook.name}`}>
          {hook.moves.map((move) => (
            <li key={move.key}>
              {`${move.text} · `}
              <Stamp shortText={move.at.shortText} fullText={move.at.fullText} />
              {`: ${move.reason}`}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function TicketHooks({ hookPoints }: { readonly hookPoints: readonly HookPointGroupModel[] }) {
  return (
    <>
      {hookPoints.map((group) => (
        <section key={group.hookPoint} className="board-detail-hook-point" data-place={group.place} aria-label={`${group.title}, ${group.placeText.toLowerCase()}`}>
          <p className="board-detail-hook-point-title">
            <Text bold>{group.title}</Text>
            <Text muted>{` · ${group.placeText}`}</Text>
          </p>
          <ul className="board-detail-hooks">
            {group.hooks.map((hook) => <HookRow key={hook.hookId} hook={hook} />)}
          </ul>
        </section>
      ))}
    </>
  );
}

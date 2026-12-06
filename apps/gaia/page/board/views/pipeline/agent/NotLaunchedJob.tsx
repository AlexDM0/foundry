/**
 * A job whose launch forge refused for its agent's program or billing, in place of a Running it never reached: "Not launched" with forge's
 * own words of why, that forge stops retrying and launches it by itself once that is fixed, and the ways to fix it: choose the program or
 * the billing, or have forge look again.
 */
import type { BoardJobNotLaunchedDocument } from '../../../../@types/board/BoardAgentDocuments.ts';
import {
  Button,
  Row,
  Tag,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';
import { CommandButton }                      from '../../../shared/commands/CommandButton.tsx';
import { useBoardHrefOf, useBoardNavigation } from '../../../shared/routing/BoardRouteLinks.ts';
import type { NotLaunchedFix }                from '../PipelineViewModel.ts';
import { AgentChoiceModel }                   from './AgentChoiceModel.ts';

export interface NotLaunchedJobProps {
  readonly jobId:       string | null;
  readonly notLaunched: BoardJobNotLaunchedDocument;
  /** Where the cause is fixed (`PipelineViewModel.notLaunchedFixOf`); `null` where the page shown fixes it, as Billing's "Change the agent". */
  readonly fix:         NotLaunchedFix | null;
}

/** The way to a fix: a link, or, while an open setup shows another step, the move that shows the step the fix is made at. */
export function NotLaunchedFixControl({ fix, compact = false }: { readonly fix: NotLaunchedFix; readonly compact?: boolean }) {
  const hrefOf = useBoardHrefOf();
  const navigateTo = useBoardNavigation();
  if (fix.opening === null) return <Button label={fix.label} compact={compact} href={hrefOf(fix.route)} />;
  return <CommandButton label={fix.label} compact={compact} command={fix.opening} onApplied={() => navigateTo(fix.route)} />;
}

export function NotLaunchedJob({ jobId, notLaunched, fix }: NotLaunchedJobProps) {
  const jobName = jobId ?? 'the job';
  const fixedThing = notLaunched.cause === 'billing-not-offered' ? 'billing' : 'program';
  return (
    <section className="board-agent-not-launched" aria-label={`${jobName} not launched`}>
      <Row centerY gap="eight" wrap>
        <Tag text="Not launched" tone="error" />
        <Text mono>{jobName}</Text>
        <Text muted>{`Forge stops retrying until the ${fixedThing} is fixed, then launches ${jobName} by itself.`}</Text>
      </Row>
      <Text>{notLaunched.text}</Text>
      <Row centerY gap="eight" wrap>
        {fix === null ? null : <NotLaunchedFixControl fix={fix} />}
        <CommandButton label="Look again" command={AgentChoiceModel.lookAgainCommand()} wait={AgentChoiceModel.lookAgainWait} />
      </Row>
    </section>
  );
}

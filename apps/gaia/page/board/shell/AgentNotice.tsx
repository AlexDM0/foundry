/** The board's notice about its agent over every tab: why a job is not launched, or that no agent is chosen, with the way to fix it. */
import { Banner, Row } from '../../lib/design-system/DesignSystemInterface.ts';

import { CommandButton }         from '../shared/commands/CommandButton.tsx';
import { AgentChoiceModel }      from '../views/pipeline/agent/AgentChoiceModel.ts';
import { NotLaunchedFixControl } from '../views/pipeline/agent/NotLaunchedJob.tsx';
import type { AgentNoticeView }  from './AgentNoticeModel.ts';

export function AgentNotice({ notice }: { readonly notice: AgentNoticeView }) {
  return (
    <div className="board-agent-notice">
      <Banner
        tone={notice.tone}
        role="status"
        text={notice.text}
        action={(
          <Row centerY gap="eight">
            <NotLaunchedFixControl fix={notice.action} compact />
            {notice.offersLookAgain ? <CommandButton label="Look again" command={AgentChoiceModel.lookAgainCommand()} compact wait={AgentChoiceModel.lookAgainWait} /> : null}
          </Row>
        )}
      />
    </div>
  );
}

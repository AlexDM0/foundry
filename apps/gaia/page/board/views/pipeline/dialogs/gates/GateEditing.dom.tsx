/**
 * Edit mode's gates in a happy-dom document: a gate step's row gets its pencil, ring and switch only while the draft can change; "Edit gate"
 * opens over "Edit step", which keeps its unsaved values; a gate "New gate" places from the step joins the step's list once the draft has
 * it; the Gates panel's edits open their dialogs; a refusal at another row stands at the dialog as a whole.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';
import { useState } from 'react';

import type { BoardPipelineDraftEditDocument, BoardPipelineRecordDefinitionDocument } from '../../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { clickSettled }                                                               from '../../../../testing/FakeControls.ts';
import { NO_GATE_STATISTICS }                                                         from '../../../../testing/GateStatisticsFixture.ts';
import { exampleRecordDefinition }                                                    from '../../../../testing/PipelineFixture.ts';
import type { DraftEditAnswer }                                                       from '../../hooks/HookEditing.tsx';
import { ViewModeModel }                                                              from '../../view/ViewModeModel.ts';
import { useGateEditing }                                                             from './GateEditing.tsx';

afterEach(cleanup);

const DEFINITION = exampleRecordDefinition();

interface HarnessProps {
  readonly draftCanChange: boolean;
  readonly sent:           BoardPipelineDraftEditDocument[];
  readonly answer?:        DraftEditAnswer;
}

/** The draft as the forge would leave it after a "New gate" placed in Build gates. */
function withNewGateInBuild(definition: BoardPipelineRecordDefinitionDocument): BoardPipelineRecordDefinitionDocument {
  const audit = {
    gateId:                'gate-5',
    name:                  'audit',
    folder:                null,
    command:               'bun audit',
    fixCommand:            null,
    network:               { kind: 'does-not-reach' },
    writesOutsideWorktree: [],
    definedBy:             [],
    forgeOnly:             false,
  } as const;
  const { buildGates } = definition.buildPhase;
  return {
    ...definition,
    gates:      [...definition.gates, audit],
    buildPhase: { ...definition.buildPhase, buildGates: { ...buildGates, placedGateIds: [...buildGates.placedGateIds, 'gate-5'] } },
  };
}

function Harness({ draftCanChange, sent, answer = { verdict: 'applied' } }: HarnessProps) {
  const [definition, setDefinition] = useState(DEFINITION);
  const editing = useGateEditing({
    definition,
    figureSources: { statistics: NO_GATE_STATISTICS, profileRuns: [], inSetup: false },
    draftCanChange,
    sendEdits:     (edits) => {
      sent.push(...edits);
      if (answer.verdict === 'applied' && edits.some((edit) => edit.kind === 'define-gate')) setDefinition(withNewGateInBuild);
      return Promise.resolve(answer);
    },
    onOpen: () => undefined,
  });
  const rows = ViewModeModel.phasesOf(definition).flatMap((phase) => phase.entries.flatMap((entry) => (entry.kind === 'row' ? [entry.row] : [])));
  return (
    <>
      <ul>
        {rows.map((row) => {
          const parts = editing.rowPartsOf(row, undefined);
          const rowSwitch = editing.switchOf(row);
          return (
            <li key={row.rowKey} data-ring={parts?.ring}>
              {parts?.onEdit === undefined ? null : <button type="button" onClick={parts.onEdit}>{`Edit ${row.name}`}</button>}
              {rowSwitch === undefined ? null : <button type="button" onClick={rowSwitch.onToggle}>{rowSwitch.accessibleName}</button>}
            </li>
          );
        })}
      </ul>
      {editing.panelEditing === undefined
        ? null
        : <button type="button" onClick={() => editing.panelEditing?.onEditPrepareStep('prepare-1')}>Edit install</button>}
      {editing.dialog}
    </>
  );
}

function dialog(name: string): HTMLElement {
  return screen.getByRole('dialog', { name });
}

describe('a gate step\'s row in edit mode', () => {
  test('carries a pencil and its switch, which sends the switch at once', async () => {
    const sent: BoardPipelineDraftEditDocument[] = [];
    render(<Harness draftCanChange sent={sent} />);
    expect(screen.getByRole('button', { name: 'Edit Airlock merge' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Edit Builder' })).toBeNull();
    await clickSettled(screen.getByRole('button', { name: 'Run merge gates' }));
    expect(sent).toEqual([{ kind: 'set-step-switch', stepKey: 'airlock-merge', enabled: false }]);
  });

  test('carries neither while the draft cannot change', () => {
    render(<Harness draftCanChange={false} sent={[]} />);
    expect(screen.queryByRole('button', { name: 'Edit Build gates' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Run build gates' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit install' })).toBeNull();
  });
});

describe('the gate dialogs in edit mode', () => {
  test('"Edit gate" opens over "Edit step", which keeps its unsaved name when it closes', () => {
    render(<Harness draftCanChange sent={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Build gates' }));
    fireEvent.change(within(dialog('Edit step')).getByRole('textbox', { name: 'Name' }), { target: { value: 'Quick gates' } });
    fireEvent.click(within(dialog('Edit step')).getByRole('button', { name: 'Edit gate lint' }));
    expect(dialog('Edit gate')).toBeDefined();
    fireEvent.click(within(dialog('Edit gate')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Edit gate' })).toBeNull();
    expect((within(dialog('Edit step')).getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe('Quick gates');
  });

  test('a gate "New gate" places from the step joins its list once the draft has it', async () => {
    const sent: BoardPipelineDraftEditDocument[] = [];
    render(<Harness draftCanChange sent={sent} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Build gates' }));
    fireEvent.click(within(dialog('Edit step')).getByRole('button', { name: 'Add a gate' }));
    fireEvent.click(within(dialog('Edit step')).getByRole('button', { name: 'Define a new gate' }));
    fireEvent.change(within(dialog('New gate')).getByRole('textbox', { name: 'Name' }), { target: { value: 'audit' } });
    fireEvent.change(within(dialog('New gate')).getByRole('textbox', { name: 'Command' }), { target: { value: 'bun audit' } });
    await clickSettled(within(dialog('New gate')).getByRole('button', { name: 'Add gate' }));
    await act(() => Promise.resolve());
    expect(sent[0]).toMatchObject({ kind: 'define-gate', placeInGateStep: 'build-gates' });
    expect(within(dialog('Edit step')).getByRole('button', { name: 'Move audit' })).toBeDefined();
    await clickSettled(within(dialog('Edit step')).getByRole('button', { name: 'Save' }));
    expect(sent[1]).toMatchObject({ kind: 'save-gate-step', placedGateIds: ['gate-1', 'gate-2', 'gate-3', 'gate-5'] });
  });

  test('the Gates panel\'s edit opens the prepare step\'s dialog', () => {
    render(<Harness draftCanChange sent={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit install' }));
    expect(dialog('Edit prepare step')).toBeDefined();
  });

  test('a refusal at another row stands at the dialog as a whole', async () => {
    const answer: DraftEditAnswer = { verdict: 'refused', refusal: 'Test criteria still reads plan.md.', place: { row: { kind: 'hook', hookId: 'hook-1' }, field: 'context[0]' } };
    render(<Harness draftCanChange sent={[]} answer={answer} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Review gates' }));
    await clickSettled(within(dialog('Edit step')).getByRole('button', { name: 'Save' }));
    expect(within(dialog('Edit step')).getByRole('alert').textContent).toBe('Test criteria still reads plan.md.');
  });
});

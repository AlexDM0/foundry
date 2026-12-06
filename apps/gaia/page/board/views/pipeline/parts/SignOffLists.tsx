/**
 * The fields an approval and a hook done by User share: "You must sign off" and "You also see", each the list control with "Choose an
 * artifact", and "Show me" as two radio cards. Approve the code adds a fixed first row to each list, and a field under the first list.
 */
import { useId, type ReactNode } from 'react';

import type { BoardShowMeDocument }                 from '../../../../@types/board/BoardPipelineRecordDocuments.ts';
import { ChoiceInput, ChoiceOption, Text }          from '../../../../lib/design-system/DesignSystemInterface.ts';
import { ArtifactListControl, type ListedArtifact } from './ArtifactListControl.tsx';
import {
  LIST_NAMES,
  SHOW_ME_WORDS,
  type SignOffListName,
  type SignOffLists,
  SignOffListsModel,
  type SignOffOffers
} from './SignOffListsModel.ts';

export interface SignOffListsProps {
  readonly lists:              SignOffLists;
  readonly offers:             SignOffOffers;
  readonly onChange:           (lists: SignOffLists) => void;
  /** Approve the code's rows that are always there, first in each list. */
  readonly fixedRows?:         Readonly<Record<SignOffListName, string>>;
  /** A hint after "Show me", such as Approve the code's "For the artifacts only". */
  readonly showMeHint?:        string;
  /** A field drawn under "You must sign off". */
  readonly underMustSignOff?:  ReactNode;
  /** The forge's or the dialog's sentence under each list and under "Show me". */
  readonly refusals:           Readonly<Partial<Record<SignOffListName | 'showMe', string>>>;
  /** The list whose menu a painted screen draws open. */
  readonly menuIsOpenAtMount?: SignOffListName;
}

const FIXED_ROW_HINT = 'Always';

const SHOW_ME_CHOICES: readonly BoardShowMeDocument[] = ['what-changed-since-signed-off', 'the-whole-artifact'];

function Refusal({ refusal }: { readonly refusal: string | undefined }) {
  return refusal === undefined ? null : <p className="board-pipeline-delivers-refusal" role="alert">{refusal}</p>;
}

export function SignOffLists({
  lists, offers, onChange, fixedRows, showMeHint, underMustSignOff, refusals, menuIsOpenAtMount
}: SignOffListsProps) {
  const showMeGroupName = useId();
  const listOf = (list: SignOffListName) => {
    const fixed: ListedArtifact[] = fixedRows === undefined ? [] : [{
      fileName: fixedRows[list], deliveredBy: '', fixedHint: FIXED_ROW_HINT, isNoFile: true,
    }];
    return (
      <div className="board-pipeline-hook-dialog-field">
        <span className="board-pipeline-delivers-label">{LIST_NAMES[list]}</span>
        <ArtifactListControl
          label={LIST_NAMES[list]}
          entries={[...fixed, ...SignOffListsModel.listedEntriesOf(lists[list], offers)]}
          onRemove={(name) => onChange(SignOffListsModel.listsAfterRemove(lists, list, name))}
          menuLabel="Choose an artifact"
          before={SignOffListsModel.menuOf(list, lists, offers)}
          after={offers.after}
          onPick={(name) => onChange(SignOffListsModel.listsAfterPick(lists, list, name, offers))}
          emptyLine="Nothing earlier left to add"
          menuIsOpenAtMount={menuIsOpenAtMount === list}
        />
        <Refusal refusal={refusals[list]} />
      </div>
    );
  };
  return (
    <>
      {listOf('mustSignOff')}
      {underMustSignOff}
      {listOf('alsoSee')}
      <div className="board-pipeline-hook-dialog-field">
        <span className="board-pipeline-delivers-head">
          <span className="board-pipeline-delivers-label">Show me</span>
          {showMeHint === undefined ? null : <Text typeRole="small" muted>{showMeHint}</Text>}
        </span>
        <div className="board-pipeline-sign-off-show-me" role="radiogroup" aria-label="Show me">
          {SHOW_ME_CHOICES.map((showMe) => (
            <ChoiceOption
              key={showMe}
              label={SHOW_ME_WORDS[showMe]}
              chosen={showMe === lists.showMe}
              variant="card"
              chosenLook="filled"
              input={(
                <ChoiceInput
                  type="radio"
                  name={showMeGroupName}
                  checked={showMe === lists.showMe}
                  accessibleName={SHOW_ME_WORDS[showMe]}
                  onChange={() => onChange({ ...lists, showMe })}
                />
              )}
            />
          ))}
        </div>
        <Refusal refusal={refusals.showMe} />
      </div>
    </>
  );
}

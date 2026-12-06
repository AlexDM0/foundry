/**
 * The list control of an agent's Context, a script's Reads and an approval's two lists: a row per file, its name as a mono chip over who
 * delivers it, with its remove button or the hint of a fixed row, and a last row that opens the menu of the files delivered before this
 * step, which it may add, and those delivered after it, which it cannot.
 */
import { useState } from 'react';

import {
  Icon,
  IconButton,
  Menu,
  MenuGroup,
  MenuItem,
  Text
} from '../../../../lib/design-system/DesignSystemInterface.ts';

export interface ListedArtifact {
  readonly fileName:     string;
  readonly deliveredBy:  string;
  /** An approval's " · at least one" or " · any number". */
  readonly signOffNote?: string;
  /** The line in place of "Delivered by …", such as the constitution's "Added by default". */
  readonly sourceLine?:  string;
  /** A fixed row, such as Approve the code's "The code of the ticket": this hint in place of the remove button and of the source line. */
  readonly fixedHint?:   string;
  /** An entry that is no file, such as the code, reads in words, not as a mono chip. */
  readonly isNoFile?:    boolean;
}

/** An earlier file: one to add, one already in the list, or one in the approval's other list that picking moves here. */
export type EarlierArtifactState = 'add' | 'added' | { readonly movesFrom: string };

export interface EarlierArtifact {
  readonly fileName: string;
  readonly source:   string;
  readonly state:    EarlierArtifactState;
}

export interface LaterArtifact {
  readonly fileName: string;
  readonly source:   string;
}

export interface ArtifactListControlProps {
  readonly label:              string;
  readonly entries:            readonly ListedArtifact[];
  readonly onRemove:           (fileName: string) => void;
  /** "Add context" or "Choose an artifact". */
  readonly menuLabel:          string;
  readonly before:             readonly EarlierArtifact[];
  readonly after:              readonly LaterArtifact[];
  readonly onPick:             (fileName: string) => void;
  /** The one muted line of the first group when nothing earlier is left to add. */
  readonly emptyLine:          string;
  /** The menu is open as the control mounts, as a painted screen draws it. */
  readonly menuIsOpenAtMount?: boolean;
}

function EarlierItem({ artifact, onPick }: { readonly artifact: EarlierArtifact; readonly onPick: (fileName: string) => void }) {
  const choose = () => onPick(artifact.fileName);
  if (artifact.state === 'added') return <MenuItem label={artifact.fileName} hint="Added" disabled closing="stays-open" onChoose={choose} />;
  if (artifact.state === 'add') return <MenuItem label={artifact.fileName} hint={artifact.source} closing="return-focus" onChoose={choose} />;
  return <MenuItem label={artifact.fileName} hint={`In ${artifact.state.movesFrom}`} description="Moves it here" closing="return-focus" onChoose={choose} />;
}

function EntryRow({ entry, onRemove }: { readonly entry: ListedArtifact; readonly onRemove: (fileName: string) => void }) {
  const sourceLine = `${entry.sourceLine ?? `Delivered by ${entry.deliveredBy}`}${entry.signOffNote ?? ''}`;
  return (
    <li className="board-pipeline-list-control-entry">
      <span className="board-pipeline-list-control-file">
        <span className={entry.isNoFile === true ? 'board-pipeline-list-control-words' : 'board-pipeline-list-control-chip'}>{entry.fileName}</span>
        {entry.fixedHint === undefined ? <Text typeRole="small" muted>{sourceLine}</Text> : null}
      </span>
      {entry.fixedHint === undefined
        ? <IconButton glyph="close" accessibleName={`Remove ${entry.fileName}`} onPress={() => onRemove(entry.fileName)} />
        : <Text typeRole="small" muted>{entry.fixedHint}</Text>}
    </li>
  );
}

export function ArtifactListControl({
  label, entries, onRemove, menuLabel, before, after, onPick, emptyLine, menuIsOpenAtMount = false
}: ArtifactListControlProps) {
  const [menuIsOpen, setMenuIsOpen] = useState(menuIsOpenAtMount);
  return (
    <div className="board-pipeline-list-control" role="group" aria-label={label}>
      <ul className="board-pipeline-list-control-entries">
        {entries.map((entry) => <EntryRow key={entry.fileName} entry={entry} onRemove={onRemove} />)}
      </ul>
      <Menu
        label={menuLabel}
        trigger="outlined"
        align="start"
        overlays
        isOpen={menuIsOpen}
        onOpenChange={setMenuIsOpen}
        triggerContent={(
          <>
            {menuLabel}
            <span className="board-pipeline-list-control-chevron"><Icon name="chevron-down" label={null} /></span>
          </>
        )}
      >
        <MenuGroup heading="Delivered before this step">
          {before.length === 0
            ? <span className="board-pipeline-list-control-empty">{emptyLine}</span>
            : before.map((artifact) => <EarlierItem key={artifact.fileName} artifact={artifact} onPick={onPick} />)}
        </MenuGroup>
        {after.length === 0
          ? null
          : (
            <MenuGroup heading="Delivered after this step" holdsBack>
              {after.map((artifact) => (
                <MenuItem key={artifact.fileName} label={artifact.fileName} hint={artifact.source} closing="return-focus" onChoose={() => onPick(artifact.fileName)} />
              ))}
            </MenuGroup>
          )}
      </Menu>
    </div>
  );
}

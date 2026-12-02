/**
 * The field Delivers: a row per file the step or hook delivers, its name in a mono field, what it expects, an "at most" for the open
 * counts, and its remove button; a refused name is outlined and its refusal drawn under the row. Under the list, the files the instructions
 * name that Delivers lacks, each with "Add it", and under a row the line that the instructions never name its file.
 */
import {
  useEffect,
  useId,
  useRef,
  type ReactNode
} from 'react';

import {
  Button,
  IconButton,
  Menu,
  MenuItem,
  TextButton,
  TextField,
  Toggletip
} from '../../../../lib/design-system/DesignSystemInterface.ts';

/** How many of a file the step or hook delivers. */
export type DeliveredCount = 'exactly-one' | 'at-least-one' | 'any-number';

export interface DeliveredFile {
  readonly fileName: string;
  readonly expects:  DeliveredCount;
  /** The most it may deliver, for the open counts; absent, no limit. */
  readonly atMost?:  number;
  /** Why the file name is refused, drawn under its row. */
  readonly refusal?: string;
}

export interface DeliversFieldProps {
  readonly entries:          readonly DeliveredFile[];
  readonly onChange:         (index: number, entry: DeliveredFile) => void;
  /** Adds an empty row expecting exactly one; the focus moves to its name. */
  readonly onAdd:            () => void;
  /** Adds the named file expecting exactly one, from the line that the instructions name it. */
  readonly onAddNamed:       (fileName: string) => void;
  readonly onRemove:         (index: number) => void;
  /** Files the instructions name that Delivers lacks. */
  readonly namedButMissing:  readonly string[];
  /** Files Delivers lists that the instructions never name. */
  readonly listedButUnnamed: readonly string[];
  /** The explanation behind "?" beside the field's name. */
  readonly aboutFileNames:   ReactNode;
}

const COUNT_WORDS: Readonly<Record<DeliveredCount, string>> = {
  'exactly-one':  'Exactly one',
  'at-least-one': 'At least one',
  'any-number':   'Any number',
};
const DELIVERED_COUNTS: readonly DeliveredCount[] = ['exactly-one', 'at-least-one', 'any-number'];
const SMALLEST_AT_MOST = 1;

/** The typed "at most": a whole number of at least one, or no limit when the field is empty or holds anything else. */
function atMostOf(typed: string): number | undefined {
  const value = Number.parseInt(typed, 10);
  return Number.isInteger(value) && value >= SMALLEST_AT_MOST ? value : undefined;
}

function withoutAtMost(entry: DeliveredFile): DeliveredFile {
  return { fileName: entry.fileName, expects: entry.expects, ...(entry.refusal === undefined ? {} : { refusal: entry.refusal }) };
}

interface DeliveredRowProps {
  readonly entry:       DeliveredFile;
  readonly index:       number;
  readonly isUnnamed:   boolean;
  readonly onChange:    (index: number, entry: DeliveredFile) => void;
  readonly onRemove:    (index: number) => void;
  readonly fileNameRef: (element: HTMLInputElement | null) => void;
}

function DeliveredRow({
  entry, index, isUnnamed, onChange, onRemove, fileNameRef
}: DeliveredRowProps) {
  const refusalElementId = useId();
  const refusalDescribes = entry.refusal === undefined ? {} : { invalid: true, describedBy: refusalElementId };
  const atMostChange = (typed: string) => {
    const atMost = atMostOf(typed);
    onChange(index, atMost === undefined ? withoutAtMost(entry) : { ...entry, atMost });
  };
  return (
    <li className="board-pipeline-delivers-entry">
      <div className="board-pipeline-delivers-line">
        <TextField
          label="File name"
          labelHidden
          mono
          value={entry.fileName}
          inputRef={fileNameRef}
          onChange={(fileName) => onChange(index, { ...entry, fileName })}
          {...refusalDescribes}
        />
        <Menu label={`Expects, ${entry.fileName}`} trigger="outlined" align="start" triggerContent={COUNT_WORDS[entry.expects]}>
          {DELIVERED_COUNTS.map((expects) => (
            <MenuItem
              key={expects}
              label={COUNT_WORDS[expects]}
              pressed={expects === entry.expects}
              closing="return-focus"
              onChoose={() => onChange(index, expects === 'exactly-one' ? withoutAtMost({ ...entry, expects }) : { ...entry, expects })}
            />
          ))}
        </Menu>
        {entry.expects === 'exactly-one'
          ? null
          : (
            <span className="board-pipeline-delivers-at-most">
              <TextField label="at most" mono placeholder="no limit" value={entry.atMost === undefined ? '' : String(entry.atMost)} onChange={atMostChange} />
            </span>
          )}
        <IconButton glyph="close" accessibleName={`Remove ${entry.fileName}`} onPress={() => onRemove(index)} />
      </div>
      {entry.refusal === undefined ? null : <p id={refusalElementId} className="board-pipeline-delivers-refusal" role="alert">{entry.refusal}</p>}
      {isUnnamed
        ? (
          <p className="board-pipeline-delivers-note">
            {'The instructions do not name '}
            <span className="board-pipeline-delivers-file">{entry.fileName}</span>
            .
          </p>
        )
        : null}
    </li>
  );
}

export function DeliversField({
  entries, onChange, onAdd, onAddNamed, onRemove, namedButMissing, listedButUnnamed, aboutFileNames
}: DeliversFieldProps) {
  const labelElementId = useId();
  const fileNameFields = useRef<(HTMLInputElement | null)[]>([]);
  const focusesTheNewRow = useRef(false);
  useEffect(() => {
    if (!focusesTheNewRow.current) return;
    focusesTheNewRow.current = false;
    fileNameFields.current[entries.length - 1]?.focus();
  }, [entries.length]);
  return (
    <div className="board-pipeline-delivers" role="group" aria-labelledby={labelElementId}>
      <div className="board-pipeline-delivers-head">
        <span id={labelElementId} className="board-pipeline-delivers-label">Delivers</span>
        <Toggletip label="About file names">{aboutFileNames}</Toggletip>
      </div>
      <ul className="board-pipeline-delivers-entries">
        {entries.map((entry, index) => (
          <DeliveredRow
            // A row is known by its place, since its file name is what the row edits.
            key={index}
            entry={entry}
            index={index}
            isUnnamed={listedButUnnamed.includes(entry.fileName)}
            onChange={onChange}
            onRemove={onRemove}
            fileNameRef={(element) => {
              fileNameFields.current[index] = element;
            }}
          />
        ))}
      </ul>
      <span className="board-pipeline-delivers-add">
        <Button
          label="Add an artifact"
          onPress={() => {
            focusesTheNewRow.current = true;
            onAdd();
          }}
        />
      </span>
      {namedButMissing.map((fileName) => (
        <p key={fileName} className="board-pipeline-delivers-note">
          {'The instructions also name '}
          <span className="board-pipeline-delivers-file">{fileName}</span>
          {'. '}
          <TextButton label="Add it" onPress={() => onAddNamed(fileName)} />
        </p>
      ))}
    </div>
  );
}

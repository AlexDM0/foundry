/**
 * The lines one change since the version signed off touched, drawn after the text they stand in: each with its sign in the gutter, "+"
 * added, "−" removed and struck, "~" changed with what it was struck beside what it is now. The words of each sign are there for
 * assistive technology.
 */
import { LineChangesUtil, type ChangedLine, type LineChange } from '../../utils/LineChangesUtil.ts';

const SIGN_GLYPHS = { added: '+', removed: '−', changed: '~' } as const satisfies Readonly<Record<ChangedLine['sign'], string>>;

const SIGN_WORDS = { added: 'Added', removed: 'Removed', changed: 'Changed' } as const satisfies Readonly<Record<ChangedLine['sign'], string>>;

function ChangedLineRow({ line }: { readonly line: ChangedLine }) {
  return (
    <li className="board-document-change-line" data-sign={line.sign}>
      <span className="board-document-change-sign" aria-hidden="true">{SIGN_GLYPHS[line.sign]}</span>
      <span className="board-visually-hidden">{`${SIGN_WORDS[line.sign]}: `}</span>
      {line.sign === 'changed'
        ? (
          <span className="board-document-change-text">
            <span className="board-document-note">was: </span>
            <del>{line.was}</del>
            <span className="board-document-note"> now: </span>
            <span>{line.now}</span>
          </span>
        )
        : <span className="board-document-change-text">{line.sign === 'removed' ? <del>{line.text}</del> : line.text}</span>}
    </li>
  );
}

export function DocumentChangeMarks({ change }: { readonly change: LineChange }) {
  return (
    <ul className="board-document-change" aria-label={`Changes at line ${change.replacementFromLine}`}>
      {LineChangesUtil.changedLinesOf(change).map((line, i) => <ChangedLineRow key={i} line={line} />)}
    </ul>
  );
}

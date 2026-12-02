/**
 * Rows in groups under their headings, each row a button that opens its details below it, one row open at a time: the open row takes the
 * selection ring across its whole width and shows its details as a region named by the row, with its action under them; a closed row may
 * show an end part, such as a state or a count.
 */
import { useId, type ReactNode } from 'react';

import type { TextElement } from '../atoms/Text.tsx';

export interface DisclosureRow {
  readonly id:      string;
  readonly label:   string;
  /** Shown at the end of the row while it is closed. */
  readonly end?:    ReactNode;
  readonly details: ReactNode;
  /** Shown under the details of the open row. */
  readonly action?: ReactNode;
}

export interface DisclosureGroup {
  readonly heading: string;
  readonly rows:    readonly DisclosureRow[];
}

export interface DisclosureListProps {
  readonly groups:          readonly DisclosureGroup[];
  /** The open row, or `null` while every row is closed. */
  readonly openRowId:       string | null;
  /** The row to open, or `null` when the open row is pressed again and closes. */
  readonly onOpenRow:       (rowId: string | null) => void;
  readonly headingElement?: TextElement;
}

export function DisclosureList({
  groups, openRowId, onOpenRow, headingElement = 'h3'
}: DisclosureListProps) {
  const listElementId = useId();
  const Heading = headingElement;
  return (
    <div className="design-system-disclosure-list">
      {groups.map((group, groupIndex) => {
        const headingElementId = `${listElementId}-group-${groupIndex}`;
        return (
          <section key={group.heading} className="design-system-disclosure-list-group" aria-labelledby={headingElementId}>
            <Heading id={headingElementId} className="design-system-disclosure-list-heading">{group.heading}</Heading>
            <ul className="design-system-disclosure-list-rows">
              {group.rows.map((row, rowIndex) => {
                const isOpen = row.id === openRowId;
                const rowElementId = `${headingElementId}-row-${rowIndex}`;
                const regionElementId = `${rowElementId}-details`;
                return (
                  <li key={row.id} className="design-system-disclosure-list-row" data-open={isOpen ? '' : undefined}>
                    <div className="design-system-disclosure-list-row-head">
                      <button
                        id={rowElementId}
                        type="button"
                        className="design-system-disclosure-list-row-button"
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? regionElementId : undefined}
                        onClick={() => onOpenRow(isOpen ? null : row.id)}
                      >
                        {row.label}
                      </button>
                      {isOpen || row.end === undefined ? null : <span className="design-system-disclosure-list-row-end">{row.end}</span>}
                    </div>
                    {isOpen
                      ? (
                        <div id={regionElementId} className="design-system-disclosure-list-details" role="region" aria-labelledby={rowElementId}>
                          {row.details}
                          {row.action === undefined ? null : <div className="design-system-disclosure-list-action">{row.action}</div>}
                        </div>
                      )
                      : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

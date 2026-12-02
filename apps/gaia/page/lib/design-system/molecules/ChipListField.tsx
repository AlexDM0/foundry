/**
 * A field of values shown as chips, each with its remove button, and an add button that turns into a text field in the chip row: Enter
 * adds the typed value and keeps the field for the next, Esc drops the field and hands the focus back to the add button.
 */
import {
  useId,
  useRef,
  useState,
  type KeyboardEvent
} from 'react';

import { IconButton } from '../atoms/IconButton.tsx';

export interface ChipListFieldProps {
  readonly label:        string;
  readonly values:       readonly string[];
  readonly onAdd:        (value: string) => void;
  readonly onRemove:     (value: string) => void;
  /** The add button's words, such as what one more value is. */
  readonly addLabel:     string;
  readonly removeLabel:  (value: string) => string;
  /** The text field's accessible name while a value is typed. */
  readonly fieldLabel:   string;
  /** The id of a line that describes the field, such as a refusal under it. */
  readonly describedBy?: string;
}

export function ChipListField({
  label, values, onAdd, onRemove, addLabel, removeLabel, fieldLabel, describedBy
}: ChipListFieldProps) {
  const labelElementId = useId();
  const [typedValue, setTypedValue] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement | null>(null);

  const answerKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const value = (typedValue ?? '').trim();
      if (value !== '') onAdd(value);
      setTypedValue('');
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setTypedValue(null);
      // The add button is drawn again only once the field has left, so the focus moves after that render.
      queueMicrotask(() => addButtonRef.current?.focus());
    }
  };

  return (
    <div className="design-system-chip-list-field" role="group" aria-labelledby={labelElementId} aria-describedby={describedBy}>
      <span id={labelElementId} className="design-system-chip-list-field-label">{label}</span>
      <ul className="design-system-chip-list-field-chips">
        {values.map((value) => (
          <li key={value} className="design-system-chip-list-field-chip">
            <span className="design-system-chip-list-field-value">{value}</span>
            <IconButton glyph="close" accessibleName={removeLabel(value)} onPress={() => onRemove(value)} />
          </li>
        ))}
        <li className="design-system-chip-list-field-adding">
          {typedValue === null
            ? (
              <button ref={addButtonRef} type="button" className="design-system-chip-list-field-add" onClick={() => setTypedValue('')}>
                <span aria-hidden="true">+</span>
                {addLabel}
              </button>
            )
            : (
              <input
                className="design-system-chip-list-field-input"
                type="text"
                aria-label={fieldLabel}
                value={typedValue}
                spellCheck={false}
                autoFocus
                onChange={(event) => setTypedValue(event.currentTarget.value)}
                onKeyDown={answerKey}
              />
            )}
        </li>
      </ul>
    </div>
  );
}

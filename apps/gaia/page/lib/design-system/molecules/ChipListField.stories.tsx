import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState }            from 'react';

import { ChipListField, type ChipListFieldProps } from './ChipListField.tsx';

function EditedChipListField(props: ChipListFieldProps) {
  const [values, setValues] = useState(props.values);
  return (
    <ChipListField
      {...props}
      values={values}
      onAdd={(value) => setValues([...values, value])}
      onRemove={(value) => setValues(values.filter((kept) => kept !== value))}
    />
  );
}

const meta = {
  title:     'Molecules/ChipListField',
  component: ChipListField,
  args:      {
    label:       'Example hosts',
    values:      ['example.com', 'docs.example.org'],
    onAdd:       () => undefined,
    onRemove:    () => undefined,
    addLabel:    'Add a host',
    removeLabel: (value: string) => `Remove ${value}`,
    fieldLabel:  'New host',
  },
  render: (args) => <EditedChipListField {...args} />,
} satisfies Meta<typeof ChipListField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithValues: Story = {};
export const Empty: Story = { args: { values: [] } };

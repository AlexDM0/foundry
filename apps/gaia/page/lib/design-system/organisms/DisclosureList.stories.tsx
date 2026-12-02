import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState }            from 'react';

import { Button }                                   from '../atoms/Button.tsx';
import { Text }                                     from '../atoms/Text.tsx';
import { DisclosureList, type DisclosureListProps } from './DisclosureList.tsx';

function OpenedDisclosureList(props: DisclosureListProps) {
  const [openRowId, setOpenRowId] = useState(props.openRowId);
  return <DisclosureList {...props} openRowId={openRowId} onOpenRow={setOpenRowId} />;
}

const meta = {
  title:     'Organisms/DisclosureList',
  component: DisclosureList,
  args:      {
    openRowId: 'example-plan',
    onOpenRow: () => undefined,
    groups:    [
      {
        heading: 'Example group',
        rows:    [
          {
            id:      'example-plan',
            label:   'example-plan.md',
            end:     <Text muted>Example step</Text>,
            details: <Text>An example of what the row holds.</Text>,
            action:  <Button label="Open the example" onPress={() => undefined} />,
          },
          {
            id: 'example-notes', label: 'example-notes.md', end: <Text muted>Another step</Text>, details: <Text>More example details.</Text>
          },
        ],
      },
      {
        heading: 'Another example group',
        rows:    [{ id: 'example-report', label: 'example-report.md', details: <Text>The report's example details.</Text> }],
      },
    ],
  },
  render: (args) => <OpenedDisclosureList {...args} />,
} satisfies Meta<typeof DisclosureList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const OneRowOpen: Story = {};
export const AllClosed: Story = { args: { openRowId: null } };

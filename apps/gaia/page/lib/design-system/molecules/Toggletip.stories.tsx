import type { Meta, StoryObj } from '@storybook/react-vite';

import { Text }      from '../atoms/Text.tsx';
import { Toggletip } from './Toggletip.tsx';

const meta = {
  title:     'Molecules/Toggletip',
  component: Toggletip,
  args:      { label: 'About example names', children: <Text>An example name is written in lower case, with no spaces.</Text> },
  render:    (args) => (
    <div style={{ minHeight: 140 }}>
      <Text>Example name </Text>
      <Toggletip {...args} />
    </div>
  ),
} satisfies Meta<typeof Toggletip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

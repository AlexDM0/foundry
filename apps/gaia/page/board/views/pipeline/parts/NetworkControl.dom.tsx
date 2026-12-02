/**
 * The network control, in a happy-dom document. What matters: the switch "Reaches the network" says its state; the domains show only while
 * it is on, each removed by its own button, and a typed domain is added on Enter; a refusal is an alert that describes the domains.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test
} from 'bun:test';

import { NetworkControl } from './NetworkControl.tsx';

afterEach(cleanup);

describe('the network control', () => {
  test('off, the switch says so and no domains show; a press asks to toggle', () => {
    const events: string[] = [];
    render(<NetworkControl reachesNetwork={false} domains={[]} onToggle={() => events.push('toggle')} onAddDomain={() => undefined} onRemoveDomain={() => undefined} />);
    const networkSwitch = screen.getByRole('switch', { name: 'Reaches the network' });
    expect([networkSwitch.getAttribute('aria-checked'), screen.queryByRole('group', { name: 'Domains it reaches' })]).toEqual(['false', null]);
    fireEvent.click(networkSwitch);
    expect(events).toEqual(['toggle']);
  });

  test('on, the domains show, each removed by its button, and a typed domain is added on Enter', () => {
    const events: string[] = [];
    render(
      <NetworkControl
        reachesNetwork
        domains={['staging.example.com']}
        onToggle={() => undefined}
        onAddDomain={(domain) => events.push(`add ${domain}`)}
        onRemoveDomain={(domain) => events.push(`remove ${domain}`)}
      />,
    );
    expect(screen.getByRole('group', { name: 'Domains it reaches' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Remove staging.example.com' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a domain' }));
    const field = screen.getByRole('textbox', { name: 'Domain' });
    fireEvent.change(field, { target: { value: 'api.example.com' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(events).toEqual(['remove staging.example.com', 'add api.example.com']);
  });

  test('a refusal is an alert that describes the domains', () => {
    render(
      <NetworkControl reachesNetwork domains={[]} onToggle={() => undefined} onAddDomain={() => undefined} onRemoveDomain={() => undefined} refusal="Name at least one domain" />,
    );
    const alert = screen.getByRole('alert');
    expect([alert.textContent, screen.getByRole('group', { name: 'Domains it reaches' }).getAttribute('aria-describedby')]).toEqual(['Name at least one domain', alert.id]);
  });
});

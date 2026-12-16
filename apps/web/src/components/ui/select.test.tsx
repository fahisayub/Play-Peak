// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Select } from './select';

afterEach(cleanup);

const options = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Waiting' },
];

describe('select', () => {
  it('shows the label of the chosen option, including one whose value is empty', () => {
    const { rerender } = render(
      <Select value="pending" onValueChange={vi.fn()} options={options} />,
    );
    expect(screen.getByRole('combobox').textContent).toContain('Waiting');
    rerender(<Select value="" onValueChange={vi.fn()} options={options} />);
    expect(screen.getByRole('combobox').textContent).toContain('All');
  });

  it('shows the placeholder while nothing is chosen', () => {
    render(
      <Select
        value=""
        onValueChange={vi.fn()}
        options={[{ value: 'a', label: 'A' }]}
        placeholder="Choose one"
      />,
    );
    expect(screen.getByRole('combobox').textContent).toContain('Choose one');
  });

  it('passes the error marks to the button so a screen reader hears them', () => {
    render(
      <Select
        value=""
        onValueChange={vi.fn()}
        options={options}
        id="f"
        aria-invalid
        aria-describedby="f-error"
      />,
    );
    const box = screen.getByRole('combobox');
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(box.getAttribute('aria-describedby')).toBe('f-error');
  });
});

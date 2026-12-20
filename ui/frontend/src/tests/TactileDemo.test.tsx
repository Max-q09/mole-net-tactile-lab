import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TactileDemo } from '../components/TactileDemo';

describe('TactileDemo', () => {
  it('shows the real prey-capture photographs in sequence, without video', () => {
    const { container } = render(<TactileDemo />);
    const sequence = screen.getByRole('list', { name: 'Real prey-capture sequence' });
    const items = within(sequence).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    const captions = [
      'Food ahead of the nose',
      'Nasal rays touch the food',
      'Front teeth grasp the food',
      'Food enters the mouth',
    ];
    items.forEach((item, index) => {
      expect(within(item).getByText(captions[index])).toBeInTheDocument();
      expect(within(item).getByRole('img')).toHaveAttribute('src', expect.stringContaining('.jpg'));
    });
    expect(container.querySelector('video')).toBeNull();
  });

  it('attributes real footage and distinguishes the engineering illustration', () => {
    render(<TactileDemo />);
    expect(screen.getByRole('link', { name: /Of Moles and Men/ })).toHaveAttribute('href', 'https://doi.org/10.1159/000551541');
    expect(screen.getByRole('link', { name: 'CC BY-NC 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-nc/4.0/');
    expect(screen.getByRole('link', { name: 'Open full-size cube and sphere storyboard' })).toBeInTheDocument();
    expect(screen.getByText(/not footage of a real mole/)).toBeInTheDocument();
  });
});

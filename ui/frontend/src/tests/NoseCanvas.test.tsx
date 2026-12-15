import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NoseCanvas } from '../components/NoseCanvas';
import { mockTaxels } from './fixtures/mockData';

describe('NoseCanvas', () => {
  it('renders one circle per taxel, flips cy = -y_cm, marks inactive dashed, dims arc, and exposes table', () => {
    const taxels = mockTaxels(12);
    const activeIds = new Set([0, 1, 2, 3, 4, 5]);
    const { container } = render(
      <NoseCanvas
        taxels={taxels}
        activeIds={activeIds}
        colorBy="importance"
        arc={{ start: 0, n_keep: 2 }}
        ariaLabel="Test nose canvas"
      />,
    );

    const circles = container.querySelectorAll('circle[data-taxel-id]');
    expect(circles.length).toBe(12);

    // SVG cy === -y_cm
    const first = circles[0];
    expect(Number(first.getAttribute('cy'))).toBeCloseTo(-taxels[0].y_cm, 4);

    // Inactive taxels have dashed stroke
    const inactive = container.querySelector('circle[data-taxel-id="6"]');
    expect(inactive?.getAttribute('stroke-dasharray')).toBeTruthy();

    // Arc dims rows outside [0, 2)
    const dimmed = container.querySelector('circle[data-taxel-id="11"]');
    expect(dimmed?.getAttribute('opacity')).toBe('0.35');

    // Hidden table row count equals taxels
    const rows = screen.getAllByRole('row');
    expect(rows.length).toBe(1 + 12);
  });
});

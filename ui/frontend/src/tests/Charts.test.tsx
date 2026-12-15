import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LineChart } from '../charts/LineChart';
import { GroupedBars } from '../charts/GroupedBars';
import { LatencyBars } from '../charts/LatencyBars';
import { MOCK_FINAL } from './fixtures/mockData';

describe('Charts accessibility and data tables', () => {
  it('LineChart exposes role="img" and a table with one row per point', () => {
    render(
      <LineChart
        series={[
          {
            id: 's1',
            label: 'Val',
            tone: 'series-1',
            marker: 'circle',
            points: [
              { x: 80, y: 0.9 },
              { x: 60, y: 0.85 },
            ],
          },
        ]}
        xDomain={[10, 80]}
        xLabel="Sensors"
        yLabel="Accuracy"
        ariaLabel="Line chart test"
      />,
    );
    expect(screen.getByRole('img', { name: 'Line chart test' })).toBeInTheDocument();
    expect(screen.getAllByRole('row').length).toBe(1 + 2);
  });

  it('GroupedBars excludes pooled rows (-1) and exposes table', () => {
    render(<GroupedBars rows={MOCK_FINAL.rows} ariaLabel="Grouped bars test" />);
    expect(screen.getByRole('img', { name: 'Grouped bars test' })).toBeInTheDocument();
    // 8 rows in MOCK_FINAL, 2 are contact_pct = -1 => 6 data rows + 1 header
    expect(screen.getAllByRole('row').length).toBe(1 + 6);
  });

  it('LatencyBars exposes role="img" and table rows', () => {
    render(
      <LatencyBars
        items={[
          { config: 'uniform_80', p95_ms: 7.9 },
          { config: 'mole_80', p95_ms: 2.7 },
        ]}
        budgetMs={100}
        ariaLabel="Latency test"
      />,
    );
    expect(screen.getByRole('img', { name: 'Latency test' })).toBeInTheDocument();
    expect(screen.getAllByRole('row').length).toBe(1 + 2);
  });
});

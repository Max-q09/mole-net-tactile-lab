import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Pruning from '../pages/Pruning';
import { MOCK_CURVE, MOCK_EVAL, MOCK_LAYOUTS, MOCK_SUMMARY } from './fixtures/mockData';

describe('Pruning page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('fetches eval on slider change, flips tolerance chip, and stops Play at first failing step', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/layouts')) return new Response(JSON.stringify(MOCK_LAYOUTS), { status: 200 });
      if (url.endsWith('/pruning/curve')) return new Response(JSON.stringify(MOCK_CURVE), { status: 200 });
      if (url.endsWith('/results/summary')) return new Response(JSON.stringify(MOCK_SUMMARY), { status: 200 });
      if (url.includes('/pruning/eval')) {
        const n = Number(new URL('http://localhost' + url).searchParams.get('n'));
        const row = MOCK_CURVE.rows.find((r) => r.n_taxels === n) ?? MOCK_CURVE.rows[2];
        return new Response(
          JSON.stringify({
            ...MOCK_EVAL,
            n_taxels: n,
            val_acc: row.val_acc,
            within_tolerance: row.passed,
            delta_pts: (row.val_acc - row.reference_val_acc) * 100,
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <Pruning />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByText('Within tolerance')).toBeInTheDocument());

    const slider = screen.getByRole('slider', { name: 'Active sensors' });
    fireEvent.change(slider, { target: { value: '20' } });
    vi.advanceTimersByTime(150);

    await waitFor(() => expect(screen.getByText('Below tolerance')).toBeInTheDocument());

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole('button', { name: 'Play pruning' }));
    for (let i = 0; i < 5; i++) {
      await vi.advanceTimersByTimeAsync(1000);
    }

    await waitFor(() =>
      expect(screen.getByText('Stopped: accuracy fell more than 5 points.')).toBeInTheDocument(),
    );
  });
});

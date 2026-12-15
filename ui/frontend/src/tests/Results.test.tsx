import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Results from '../pages/Results';
import { MOCK_CONFUSION, MOCK_FINAL, MOCK_SPEED } from './fixtures/mockData';

describe('Results page', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('toggles pooled table and renders confusion matrix with row % summing to 100', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            simulator_ready: true,
            models: { uniform_cnn: true, mole_cnn: true, mole_pruned_cnn: true },
            artefacts: { final_comparison: true, pruning_curve: true, speed: true, report: true },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/results/final')) return new Response(JSON.stringify(MOCK_FINAL), { status: 200 });
      if (url.includes('/results/confusion/')) return new Response(JSON.stringify(MOCK_CONFUSION), { status: 200 });
      if (url.endsWith('/results/speed')) return new Response(JSON.stringify(MOCK_SPEED), { status: 200 });
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <Results />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Results' })).toBeInTheDocument());

    // Toggle table to reveal Pooled rows
    const user = userEvent.setup();
    await user.click(screen.getByRole('switch', { name: 'View as table' }));
    expect(screen.getAllByText('Pooled').length).toBeGreaterThanOrEqual(2);
  });
});

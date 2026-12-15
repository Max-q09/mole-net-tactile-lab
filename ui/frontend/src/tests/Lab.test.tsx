import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Lab from '../pages/Lab';
import { MOCK_LAYOUTS, MOCK_META, MOCK_TOUCH } from './fixtures/mockData';

function renderLab(metaOverride = MOCK_META) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/meta')) return new Response(JSON.stringify(metaOverride), { status: 200 });
    if (url.endsWith('/layouts')) return new Response(JSON.stringify(MOCK_LAYOUTS), { status: 200 });
    if (url.endsWith('/touch')) {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      const resp = {
        ...MOCK_TOUCH,
        layout: body.layout ?? 'mole',
        no_contact: body.gap_cm === 0.5 && body.offset_x_cm === 1.5,
        prediction: body.gap_cm === 0.5 && body.offset_x_cm === 1.5 ? null : MOCK_TOUCH.prediction,
      };
      return new Response(JSON.stringify(resp), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);

  const utils = render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/lab']}>
        <Lab />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...utils, fetchMock };
}

describe('Lab page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('posts /touch on Touch click, disables Pruned when unavailable, and supports shortcuts', async () => {
    const noPrunedMeta = {
      ...MOCK_META,
      layouts: {
        ...MOCK_META.layouts,
        pruned: { label: 'Pruned', available: false, n_taxels: 80, model_tag: null, inference_only: false },
      },
    };
    const { fetchMock } = renderLab(noPrunedMeta);

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Touch Lab' })).toBeInTheDocument());

    const prunedRadio = screen.getByRole('radio', { name: 'Pruned' });
    expect(prunedRadio).toBeDisabled();

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const touchBtns = screen.getAllByRole('button', { name: 'Touch' });
    await user.click(touchBtns[0]);

    await waitFor(() => {
      const touchCalls = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/touch'));
      expect(touchCalls.length).toBeGreaterThanOrEqual(2);
    });

    // Random pose updates controls from pose_used
    await user.click(screen.getByRole('button', { name: 'Random pose' }));
    await waitFor(() => {
      const touchCalls = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/touch'));
      const lastBody = JSON.parse(String(touchCalls[touchCalls.length - 1][1]?.body));
      expect(lastBody.randomize).toBe(true);
    });

    // Shortcut '1' switches to uniform
    fireEvent.keyDown(window, { key: '1' });
    expect(screen.getByRole('radio', { name: 'Uniform' })).toHaveAttribute('aria-checked', 'true');

    // Shortcut 't' ignored inside text input
    const input = document.createElement('input');
    input.type = 'text';
    document.body.appendChild(input);
    input.focus();
    const countBefore = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/touch')).length;
    fireEvent.keyDown(input, { key: 't' });
    const countAfter = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/touch')).length;
    expect(countAfter).toBe(countBefore);
    input.remove();
  });
});

import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { useLabParams } from '../hooks/useLabParams';
import { MOCK_META } from './fixtures/mockData';

describe('useLabParams', () => {
  it('round-trips valid URL params and falls back on invalid params', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <MemoryRouter initialEntries={['/lab?obj=mug&layout=uniform&contact=50&arc=4&yaw=90&ox=5.0&scale=9.9']}>
        {children}
      </MemoryRouter>
    );

    const { result } = renderHook(() => useLabParams(MOCK_META), { wrapper });
    expect(result.current.params?.obj).toBe('mug');
    expect(result.current.params?.layout).toBe('uniform');
    expect(result.current.params?.contact).toBe(50);
    expect(result.current.params?.arc).toBe(4);
    expect(result.current.params?.yaw).toBe(90);
    // invalid scale falls back to 1.0
    expect(result.current.params?.scale).toBe(1.0);
    // ox=5.0 clamped to offset_max_cm = 1.5
    expect(result.current.params?.ox).toBeLessThanOrEqual(1.5);

    act(() => {
      result.current.setParams({ obj: 'cone', contact: 20 });
    });
    expect(result.current.params?.obj).toBe('cone');
    expect(result.current.params?.contact).toBe(20);
  });
});

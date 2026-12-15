import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Method from '../pages/Method';
import { VERBATIM_LIMITATION_TEXT } from '../content/copy';

describe('Method page', () => {
  it('renders the verbatim limitation text', () => {
    render(<Method />);
    expect(screen.getByText(VERBATIM_LIMITATION_TEXT)).toBeInTheDocument();
  });
});

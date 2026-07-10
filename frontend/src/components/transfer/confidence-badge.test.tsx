import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ConfidenceBadge } from './confidence-badge';

describe('ConfidenceBadge', () => {
  it('shows "No match" when there is no score', () => {
    render(<ConfidenceBadge score={null} />);
    expect(screen.getByText('No match')).toBeInTheDocument();
  });

  it('shows the percentage for a high-confidence match', () => {
    render(<ConfidenceBadge score={97} />);
    expect(screen.getByText('97% match')).toBeInTheDocument();
  });

  it('shows the percentage for a low-confidence match', () => {
    render(<ConfidenceBadge score={42} />);
    expect(screen.getByText('42% match')).toBeInTheDocument();
  });
});

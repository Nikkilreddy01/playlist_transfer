import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  it('renders a human-readable label for each transfer status', () => {
    render(<StatusBadge status="COMPLETED_WITH_ERRORS" />);
    expect(screen.getByText('Completed with errors')).toBeInTheDocument();
  });

  it('renders the completed state', () => {
    render(<StatusBadge status="COMPLETED" />);
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });
});

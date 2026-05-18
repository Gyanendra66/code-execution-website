import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from '@/components/StatusBadge';

describe('StatusBadge', () => {
  it.each(['success', 'failed', 'timeout', 'error'] as const)(
    'renders the %s status label',
    (status) => {
      render(<StatusBadge status={status} />);
      const expected = status === 'success' ? 'ok' : status === 'failed' ? 'fail' : status;
      expect(screen.getByText(expected, { exact: false })).toBeInTheDocument();
    },
  );
});

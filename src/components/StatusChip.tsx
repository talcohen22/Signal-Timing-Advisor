import Chip from '@mui/material/Chip';
import type { Status } from '../types';

export const STATUS_INFO: Record<Status, { label: string; color: 'error' | 'warning' | 'info' | 'success' }> = {
  over: { label: 'Over capacity', color: 'error' },
  near: { label: 'Near capacity', color: 'warning' },
  data: { label: 'Data issue', color: 'info' },
  ok: { label: 'OK', color: 'success' },
};

export function StatusChip({ status }: { status: Status }) {
  const { label, color } = STATUS_INFO[status];
  return <Chip size="small" label={label} color={color} />;
}

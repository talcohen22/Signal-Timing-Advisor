import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { levelOf } from '../logic/metrics';

const COLORS = { over: 'error', near: 'warning', ok: 'success' } as const;

export function LoadBar({ load, label }: { load: number | null; label: string }) {
  if (load === null) {
    return (
      <Typography variant="body2" color="text.secondary" aria-label={`${label}: unknown`}>
        ?
      </Typography>
    );
  }
  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {Math.round(load)}%
      </Typography>
      <LinearProgress
        variant="determinate"
        aria-label={label}
        value={Math.min(load, 100)}
        color={COLORS[levelOf(load)]}
        sx={{ height: 6, borderRadius: 3 }}
      />
    </Box>
  );
}

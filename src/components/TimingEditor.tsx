import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { evaluate, greenError, MIN_GREEN, splitFromNS, totalGreen, type Evaluation } from '../logic/metrics';
import { DIRECTIONS, type Intersection, type Split } from '../types';
import { LoadBar } from './LoadBar';

type Props = { intersection: Intersection; text: string; onChange: (text: string) => void; recommended: Split | null };

export function TimingEditor({ intersection, text, onChange, recommended }: Props) {
  const error = greenError(intersection, text);
  const total = totalGreen(intersection);
  const split = error ? null : splitFromNS(intersection, Number(text));

  const columns: { title: string; split: Split | null; result: Evaluation | null }[] = [
    { title: 'Current', split: intersection },
    { title: 'Recommended', split: recommended },
    { title: 'Yours', split },
  ].map((c) => ({ ...c, result: c.split ? evaluate(intersection, c.split) : null }));
  const shown = columns.filter((c) => c.title !== 'Recommended' || recommended);

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
        Try a timing
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Cycle {intersection.cycle}s: {total}s of green to share, {intersection.cycle - total}s yellow and all-red (fixed).
      </Typography>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0, sm: 2 }} sx={{ alignItems: { sm: 'flex-start' } }}>
        <TextField
          label="North-South green (s)"
          type="number"
          size="small"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          error={!!error}
          helperText={error ?? `East-West gets ${split!.greenEW}s`}
          slotProps={{ htmlInput: { min: MIN_GREEN, max: total - MIN_GREEN, step: 1 } }}
          sx={{ width: { xs: '100%', sm: 210 }, flexShrink: 0 }}
        />
        <Box sx={{ flexGrow: 1, px: 1 }}>
          <Slider
            aria-label="North-South green seconds"
            min={MIN_GREEN}
            max={total - MIN_GREEN}
            value={split?.greenNS ?? intersection.greenNS}
            onChange={(_, value) => onChange(String(value))}
            valueLabelDisplay="auto"
          />
        </Box>
      </Stack>

      <Stack direction="row" spacing={1} sx={{ mt: 1, mb: 2 }}>
        <Button size="small" variant="outlined" onClick={() => onChange(String(intersection.greenNS))}>
          Use current
        </Button>
        {recommended && (
          <Button size="small" variant="outlined" onClick={() => onChange(String(recommended.greenNS))}>
            Use recommended
          </Button>
        )}
      </Stack>

      <Table size="small" sx={{ tableLayout: 'fixed', '& .MuiTableCell-root': { px: { xs: 0.5, sm: 1 }, verticalAlign: 'top', overflowWrap: 'anywhere' },
          '& .MuiTableCell-head': { whiteSpace: 'normal', fontSize: { xs: '0.64rem', sm: '0.875rem' } } }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: '19%' }}>Direction (veh/h)</TableCell>
            {shown.map((c) => (
              <TableCell key={c.title}>
                {c.title === 'Recommended' ? (
                  <>
                    <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                      Recommended
                    </Box>
                    <Box component="span" sx={{ display: { sm: 'none' } }}>
                      Best
                    </Box>
                  </>
                ) : (
                  c.title
                )}
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  {c.split ? `${c.split.greenNS}s / ${c.split.greenEW}s` : 'Fix the input'}
                </Typography>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {DIRECTIONS.map((dir, index) => (
            <TableRow key={dir}>
              <TableCell>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {dir}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {intersection.volume[dir] ?? 'unknown'}
                </Typography>
              </TableCell>
              {shown.map((c) => {
                const d = c.result?.directions[index];
                return (
                  <TableCell key={c.title}>
                    <LoadBar load={d?.load ?? null} label={`${dir} load, ${c.title}`} />
                    {!!d?.excess && (
                      <Typography variant="caption" color="error">
                        +{d.excess} over
                      </Typography>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

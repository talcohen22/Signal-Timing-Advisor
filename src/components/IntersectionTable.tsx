import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import Typography from '@mui/material/Typography';
import type { DirResult } from '../logic/metrics';
import type { Row, Sort, SortKey } from '../logic/rows';
import type { Split, Status } from '../types';
import { LoadBar } from './LoadBar';
import { StatusChip } from './StatusChip';
import { WhyText } from './WhyText';

type Props = { rows: Row[]; sort: Sort; onSort: (key: SortKey) => void; onOpen: (id: string) => void };

const KIND_LABEL = { recommended: 'Recommended', custom: 'Custom', keep: 'Keep current' };

const splitText = (s: Split) => `${s.greenNS}s / ${s.greenEW}s`;

const percent = (d: DirResult | null) => (d ? `${Math.round(d.load!)}%` : '?');

const loadChange = (status: Status, before: DirResult | null, after: DirResult | null) =>
  `Worst load: ${percent(before)} → ${percent(after)}${status === 'data' ? ' (known directions only)' : ''}`;

/** Columns that do not fit are hidden on smaller screens; the drawer shows everything. */
const fromSm = { display: { xs: 'none', sm: 'table-cell' } };
const fromMd = { display: { xs: 'none', md: 'table-cell' } };
const fromLg = { display: { xs: 'none', lg: 'table-cell' } };

export function IntersectionTable({ rows, sort, onSort, onOpen }: Props) {
  const header = (key: SortKey, label: string, sx = {}) => (
    <TableCell sx={sx} sortDirection={sort.key === key ? sort.direction : false}>
      <TableSortLabel active={sort.key === key} direction={sort.key === key ? sort.direction : 'asc'} onClick={() => onSort(key)}>
        {label}
      </TableSortLabel>
    </TableCell>
  );

  return (
    <TableContainer>
      <Table sx={{ '& .MuiTableCell-root': { px: { xs: 1, sm: 2, md: 1.5, lg: 2 } } }}>
        <TableHead>
          <TableRow>
            {header('name', 'Intersection')}
            {header('status', 'Status', fromSm)}
            {header('load', 'Worst load')}
            <TableCell sx={fromLg}>Why</TableCell>
            <TableCell sx={fromMd}>Current NS / EW</TableCell>
            <TableCell sx={fromMd}>Recommended</TableCell>
            <TableCell sx={fromMd}>Your decision</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(({ intersection, status, worst, measuredWorst, why, decidedWhy, recommended, decision }) => (
            <TableRow key={intersection.id} hover onClick={() => onOpen(intersection.id)} sx={{ cursor: 'pointer' }}>
              <TableCell>
                <Button
                  variant="text"
                  sx={{ p: 0, minWidth: 0, textAlign: 'left', justifyContent: 'flex-start' }}
                  aria-label={`Open ${intersection.name}`}
                >
                  {intersection.name}
                </Button>
                <Box sx={{ display: { xs: 'block', sm: 'none' }, my: 0.5 }}>
                  <StatusChip status={status} />
                </Box>
                <Box sx={{ display: { lg: 'none' } }}>
                  <WhyText why={why} decidedWhy={decidedWhy} />
                </Box>
                {decision && (
                  <Typography variant="body2" sx={{ display: { md: 'none' }, fontWeight: 600, mt: 0.5 }}>
                    Decided {splitText(decision)}. {loadChange(status, measuredWorst, worst)}
                  </Typography>
                )}
              </TableCell>
              <TableCell sx={fromSm}>
                <StatusChip status={status} />
                {decidedWhy && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    With your timing
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                <LoadBar load={worst?.load ?? null} label={`${intersection.name} worst load`} />
              </TableCell>
              <TableCell sx={{ ...fromLg, maxWidth: 320 }}>
                <WhyText why={why} decidedWhy={decidedWhy} />
              </TableCell>
              <TableCell sx={{ ...fromMd, whiteSpace: 'nowrap' }}>{intersection.timingValid ? splitText(intersection) : 'Unknown'}</TableCell>
              <TableCell sx={{ ...fromMd, whiteSpace: 'nowrap' }}>
                {recommended ? (
                  recommended.greenNS === intersection.greenNS ? 'No change' : splitText(recommended)
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Not available
                  </Typography>
                )}
              </TableCell>
              <TableCell sx={fromMd}>
                {decision ? (
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {KIND_LABEL[decision.kind]}: {splitText(decision)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {loadChange(status, measuredWorst, worst)}
                    </Typography>
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Not decided
                  </Typography>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

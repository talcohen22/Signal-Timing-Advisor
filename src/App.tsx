import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { DetailDrawer } from './components/DetailDrawer';
import { IntersectionTable } from './components/IntersectionTable';
import { STATUS_INFO } from './components/StatusChip';
import { SummaryCards } from './components/SummaryCards';
import { Toast, type ToastMessage } from './components/Toast';
import csv from './data/sensors.csv?raw';
import { parseSensorCsv, type SensorData } from './logic/parse';
import { buildRows, filterAndSort, summarize, type Sort, type SortKey } from './logic/rows';
import { useDecisions } from './state/useDecisions';
import type { Decision, Status } from './types';

function loadData(): SensorData & { error: string | null } {
  try {
    return { ...parseSensorCsv(csv), error: null };
  } catch (e) {
    return { intersections: [], warnings: [], error: (e as Error).message };
  }
}

const data = loadData();
const STATUSES: Status[] = ['over', 'near', 'data', 'ok'];

export default function App() {
  const { decisions, error, dismissError, save, remove } = useDecisions(data.intersections);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [sort, setSort] = useState<Sort>({ key: 'status', direction: 'desc' });
  const [openId, setOpenId] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [toastOpen, setToastOpen] = useState(false);

  const rows = buildRows(data.intersections, decisions);
  const visible = filterAndSort(rows, search, status, sort);

  const notify = (id: string, action: string) => {
    const name = data.intersections.find((i) => i.id === id)?.name;
    setToast({ id: Date.now(), text: `Decision ${action} for ${name}.` });
    setToastOpen(true);
  };

  const saveDecision = (decision: Decision) => {
    const ok = save(decision);
    if (ok) notify(decision.intersectionId, 'saved');
    return ok;
  };

  const clearDecision = (id: string) => {
    const ok = remove(id);
    if (ok) notify(id, 'cleared');
    return ok;
  };

  const onSort = (key: SortKey) =>
    setSort((s) => ({
      key,
      direction: s.key === key ? (s.direction === 'asc' ? 'desc' : 'asc') : key === 'name' ? 'asc' : 'desc',
    }));

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 }, px: { xs: 1, sm: 3 } }}>
      <Typography variant="h5" component="h1">
        Signal Timing Advisor
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Load is traffic volume as a share of what the green time can pass. Select an intersection to try timings and record a decision.
      </Typography>

      {data.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          The sensor data could not be loaded. {data.error}
        </Alert>
      )}
      {data.warnings.map((warning) => (
        <Alert key={warning} severity="warning" sx={{ mb: 2 }}>
          {warning}
        </Alert>
      ))}
      {error && (
        <Alert severity="warning" onClose={dismissError} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!data.error && rows.length === 0 && <Alert severity="info">The sensor export has no intersections.</Alert>}

      {rows.length > 0 && <SummaryCards summary={summarize(rows)} onOpen={setOpenId} />}

      {rows.length > 0 && (
        <Paper variant="outlined">
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ p: 2, justifyContent: 'space-between' }}>
            <TextField
              size="small"
              label="Search intersection"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: { md: 280 } }}
            />
            <ToggleButtonGroup
              size="small"
              exclusive
              value={status}
              onChange={(_, value) => value && setStatus(value)}
              aria-label="Filter by status"
              sx={{ flexWrap: 'wrap' }}
            >
              <ToggleButton value="all">All ({rows.length})</ToggleButton>
              {STATUSES.map((s) => (
                <ToggleButton key={s} value={s}>
                  {STATUS_INFO[s].label} ({rows.filter((r) => r.status === s).length})
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Stack>

          {visible.length > 0 ? (
            <IntersectionTable rows={visible} sort={sort} onSort={onSort} onOpen={setOpenId} />
          ) : (
            <Box sx={{ p: 5, textAlign: 'center' }}>
              <Typography sx={{ mb: 1 }}>No intersections match your search and filter.</Typography>
              <Button onClick={() => { setSearch(''); setStatus('all'); }}>Clear filters</Button>
            </Box>
          )}
        </Paper>
      )}

      <DetailDrawer
        row={rows.find((r) => r.intersection.id === openId)}
        onClose={() => setOpenId(null)}
        onSave={saveDecision}
        onClear={clearDecision}
      />
      <Toast toast={toast} open={toastOpen} onClose={() => setToastOpen(false)} />
    </Container>
  );
}

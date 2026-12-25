import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { evaluate, greenError, kindOf, levelOf, splitFromNS } from '../logic/metrics';
import type { Row } from '../logic/rows';
import type { Decision } from '../types';
import { StatusChip } from './StatusChip';
import { TimingEditor } from './TimingEditor';
import { WhyText } from './WhyText';

const NOTE_LIMIT = 500;

type Props = {
  row: Row | undefined;
  onClose: () => void;
  onSave: (decision: Decision) => boolean;
  onClear: (id: string) => boolean;
};

export function DetailDrawer({ row, onClose, onSave, onClear }: Props) {
  return (
    <Drawer anchor="right" open={!!row} onClose={onClose} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 560 } } } }}>
      {row && <DrawerContent key={row.intersection.id} row={row} onClose={onClose} onSave={onSave} onClear={onClear} />}
    </Drawer>
  );
}

function DrawerContent({ row, onClose, onSave, onClear }: Props & { row: Row }) {
  const { intersection, status, why, decidedWhy, recommended, decision } = row;
  const [text, setText] = useState(String(decision?.greenNS ?? intersection.greenNS));
  const [note, setNote] = useState(decision?.note ?? '');
  const [failure, setFailure] = useState<string | null>(null);

  const error = greenError(intersection, text);
  const split = error ? null : splitFromNS(intersection, Number(text));
  const unsaved = !decision || decision.greenNS !== split?.greenNS || decision.note !== note.trim();

  const bestLoad = recommended ? evaluate(intersection, recommended).worst!.load! : null;

  const save = () => {
    if (!split) return;
    const saved = onSave({
      ...split,
      intersectionId: intersection.id,
      kind: kindOf(intersection, split),
      note: note.trim(),
      savedAt: new Date().toISOString(),
    });
    if (saved) onClose();
    else setFailure('This browser blocked saving. Your decision will be lost when the page closes.');
  };

  return (
    <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h6" component="h2">
            {intersection.name}
          </Typography>
          <StatusChip status={status} />
        </Box>
        <Button onClick={onClose}>Close</Button>
      </Stack>

      <Box>
        <WhyText why={why} decidedWhy={decidedWhy} />
      </Box>
      {intersection.issues.map((issue) => (
        <Alert key={issue.message} severity={issue.severity === 'blocking' ? 'warning' : 'info'}>
          {issue.message}
        </Alert>
      ))}

      {!intersection.timingValid ? (
        <Alert severity="warning">Timings cannot be tried or saved until the sensor data is fixed.</Alert>
      ) : bestLoad === null ? (
        <Alert severity="warning">
          No recommendation until the sensor data is fixed. You can still try timings; unknown directions show “?”.
        </Alert>
      ) : levelOf(bestLoad) === 'over' ? (
        <Alert severity="error">
          Retiming alone won’t fix this. Even the best split leaves the busiest direction at {Math.round(bestLoad)}%.
        </Alert>
      ) : levelOf(bestLoad) === 'near' ? (
        <Alert severity="warning">
          The best split, {recommended!.greenNS}s North-South and {recommended!.greenEW}s East-West, still leaves the busiest
          direction near capacity at {Math.round(bestLoad)}%.
        </Alert>
      ) : recommended!.greenNS === intersection.greenNS ? (
        <Alert severity="success">The current split is already the best one.</Alert>
      ) : (
        <Alert severity="success">
          Recommended: {recommended!.greenNS}s North-South, {recommended!.greenEW}s East-West. The busiest direction goes to{' '}
          {Math.round(bestLoad)}%.
        </Alert>
      )}

      {intersection.timingValid && (
        <>
          <Divider />
          <TimingEditor intersection={intersection} text={text} onChange={setText} recommended={recommended} />
          <Divider />

          <TextField
            label="Note (optional)"
            multiline
            minRows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            helperText={`${note.length}/${NOTE_LIMIT}`}
            slotProps={{ htmlInput: { maxLength: NOTE_LIMIT } }}
          />
          {decision && (
            <Typography variant="body2" color="text.secondary">
              Saved {new Date(decision.savedAt).toLocaleString()}: {decision.greenNS}s / {decision.greenEW}s
              {unsaved ? ' (you have unsaved changes)' : ''}
            </Typography>
          )}
          {failure && <Alert severity="error">{failure}</Alert>}
          <Stack direction="row" spacing={1}>
            <Button variant="contained" onClick={save} disabled={!split || !unsaved}>
              {split?.greenNS === intersection.greenNS ? 'Save: keep current' : 'Save decision'}
            </Button>
            {decision && (
              <Button
                color="error"
                onClick={() => {
                  const cleared = onClear(intersection.id);
                  setFailure(cleared ? null : 'This browser blocked saving. The cleared decision will return when the page reloads.');
                  setText(String(intersection.greenNS));
                  setNote('');
                }}
              >
                Clear decision
              </Button>
            )}
          </Stack>
        </>
      )}
      <Typography variant="caption" color="text.secondary">
        Based on one hour of sensor data. Apply only to periods with similar traffic.
      </Typography>
    </Stack>
  );
}

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import type { Summary } from '../logic/rows';

type CardProps = { title: string; value: string; detail: string; onClick?: () => void; children?: ReactNode };

function SummaryCard({ title, value, detail, onClick, children }: CardProps) {
  const content = (
    <CardContent>
      <Typography variant="body2" color="text.secondary">
        {title}
      </Typography>
      <Typography variant="h6" component="p">
        {value}
      </Typography>
      <Typography variant="body2">{detail}</Typography>
      {children}
    </CardContent>
  );
  return (
    <Card variant="outlined">
      {onClick ? (
        <CardActionArea onClick={onClick} sx={{ height: '100%' }}>
          {content}
        </CardActionArea>
      ) : (
        content
      )}
    </Card>
  );
}

export function SummaryCards({ summary, onOpen }: { summary: Summary; onOpen: (id: string) => void }) {
  const { urgent, gain, decided, total, dataIssues } = summary;
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, mb: 2 }}>
      <SummaryCard
        title="Most urgent"
        value={urgent ? urgent.intersection.name : 'Nothing urgent'}
        detail={urgent ? (urgent.decidedWhy ? `With your timing: ${urgent.decidedWhy}` : urgent.why) : 'No intersection is near capacity.'}
        onClick={urgent ? () => onOpen(urgent.intersection.id) : undefined}
      />
      <SummaryCard
        title="Biggest win from retiming"
        value={gain ? gain.row.intersection.name : 'No change to make'}
        detail={
          gain
            ? `Busiest direction ${Math.round(gain.from)}% → ${Math.round(gain.to)}% with ${gain.row.recommended!.greenNS}s / ${gain.row.recommended!.greenEW}s (NS / EW).`
            : 'No intersection left on its current timing gains from a new split.'
        }
        onClick={gain ? () => onOpen(gain.row.intersection.id) : undefined}
      />
      <SummaryCard
        title="Decisions made"
        value={`${decided} of ${total}`}
        detail={dataIssues ? `${dataIssues} with data issues to check.` : 'All sensor data is complete.'}
      >
        <LinearProgress
          variant="determinate"
          aria-label="Decisions made"
          value={(decided / total) * 100}
          sx={{ mt: 1, height: 6, borderRadius: 3 }}
        />
      </SummaryCard>
    </Box>
  );
}

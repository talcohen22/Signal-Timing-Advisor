import Typography from '@mui/material/Typography';

/** With a saved timing, its reason leads and the measured one stays below it. */
export function WhyText({ why, decidedWhy }: { why: string; decidedWhy: string | null }) {
  if (!decidedWhy) return <Typography variant="body2">{why}</Typography>;
  return (
    <>
      <Typography variant="body2">
        <strong>With your timing:</strong> {decidedWhy}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Now: {why}
      </Typography>
    </>
  );
}

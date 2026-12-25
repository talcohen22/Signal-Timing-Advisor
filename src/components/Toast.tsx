import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';

export type ToastMessage = { id: number; text: string };

type Props = { toast: ToastMessage | null; open: boolean; onClose: () => void };

export function Toast({ toast, open, onClose }: Props) {
  return (
    <Snackbar
      key={toast?.id}
      open={open}
      autoHideDuration={4000}
      onClose={(_, reason) => reason !== 'clickaway' && onClose()}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert severity="success" variant="filled" onClose={onClose}>
        {toast?.text}
      </Alert>
    </Snackbar>
  );
}

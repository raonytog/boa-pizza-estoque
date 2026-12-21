import { useState } from 'react';
import { Button } from '@/features/shared/components/ui/Button';
import { Input } from '@/features/shared/components/ui/Input';
import { Label } from '@/features/shared/components/ui/Label';
import { Modal } from '@/features/shared/components/ui/Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (note?: string) => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive';
  isPending?: boolean;
  showNoteInput?: boolean;
  noteLabel?: string;
  notePlaceholder?: string;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'destructive',
  isPending = false,
  showNoteInput = false,
  noteLabel = 'Motivo (opcional)',
  notePlaceholder = 'Ex.: lançado errado',
}: ConfirmDialogProps) {
  const [note, setNote] = useState('');

  const handleClose = () => {
    setNote('');
    onClose();
  };

  const handleConfirm = async () => {
    await onConfirm(note.trim() || undefined);
    setNote('');
  };

  return (
    <Modal open={open} onClose={handleClose} title={title} description={description}>
      <div className="space-y-4">
        {showNoteInput && (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-dialog-note">{noteLabel}</Label>
            <Input
              id="confirm-dialog-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={notePlaceholder}
              maxLength={500}
              disabled={isPending}
            />
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={handleClose} disabled={isPending}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === 'destructive' ? 'destructive' : 'default'}
            onClick={handleConfirm}
            disabled={isPending}
          >
            {isPending ? 'Aguarde...' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

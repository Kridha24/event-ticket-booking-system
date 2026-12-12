import Button from "./Button";
import Modal from "./Modal";

/** Confirmation dialog for destructive actions (delete event, cancel booking, delete promo). */
export default function ConfirmModal({
  title,
  message,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  loading = false,
  onConfirm,
  onClose,
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mt-1 text-sm leading-relaxed text-slate-300">{message}</p>
      <div className="mt-5 flex justify-end gap-2.5">
        <Button variant="ghost" onClick={onClose} disabled={loading}>
          Keep / Go Back
        </Button>
        <Button variant={confirmVariant} onClick={onConfirm} disabled={loading}>
          {loading ? "Processing..." : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

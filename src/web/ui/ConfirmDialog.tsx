export const REMOVE_COPY = 'Remove this? You can get it back later from Settings → Recently removed.'

export function ConfirmDialog({ open, onConfirm, onCancel, message = REMOVE_COPY, yes = 'Yes, remove it', no = 'No, keep it' }: {
  open: boolean
  onConfirm(): void
  onCancel(): void
  message?: string
  yes?: string
  no?: string
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6" role="dialog" aria-modal="true">
      <div className="w-full max-w-[600px] space-y-6 rounded-2xl bg-cream p-8 shadow-xl">
        <p className="text-2xl">{message}</p>
        <div className="flex flex-col gap-4">
          <button type="button" className="big-button" onClick={onCancel} autoFocus>{no}</button>
          <button type="button" className="danger-button" onClick={onConfirm}>{yes}</button>
        </div>
      </div>
    </div>
  )
}

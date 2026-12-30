import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'

interface Props {
  title: string
  sub?: ReactNode
  /** The main button's words, such as "Remove employee". */
  action: string
  danger?: boolean
  cancel?: string
  small?: boolean
  /** May be async. If it throws, the message is shown and the dialog stays open. */
  onConfirm: () => void | Promise<void>
  onClose: () => void
  children: ReactNode
}

/** Every form and confirmation opens in this. Confirming runs the action, then closes. A failure stays on screen. */
export function Modal({ title, sub, action, danger, cancel = 'Cancel', small, onConfirm, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      setBusy(false)
      return
    }
    onClose()
  }

  return (
    <dialog
      ref={ref}
      className={small ? 'small' : ''}
      aria-labelledby={id}
      onClose={onClose}
      onMouseDown={(e) => {
        if (small && e.target === ref.current) onClose()
      }}
    >
      <form onSubmit={submit}>
        <div className="dialog-head">
          <div>
            <h2 id={id}>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </div>
        {children}
        {error && <p className="problem dialog-error" role="alert">{error}</p>}
        <div className="dialog-foot">
          <button type="button" className="btn" autoFocus={danger} onClick={onClose}>{cancel}</button>
          <button className={`btn ${danger ? 'danger' : 'primary'}`} disabled={busy}>{busy ? 'Please wait…' : action}</button>
        </div>
      </form>
    </dialog>
  )
}

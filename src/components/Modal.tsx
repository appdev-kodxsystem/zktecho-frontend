import { X } from 'lucide-react'
import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react'

interface Props {
  title: string
  sub?: ReactNode
  /** The main button's words, such as "Remove employee". */
  action: string
  danger?: boolean
  cancel?: string
  small?: boolean
  onConfirm: () => void
  onClose: () => void
  children: ReactNode
}

/** Every form and confirmation opens in this. Confirming runs the action, then closes. */
export function Modal({ title, sub, action, danger, cancel = 'Cancel', small, onConfirm, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  function submit(e: FormEvent) {
    e.preventDefault()
    onConfirm()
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
        <div className="dialog-foot">
          <button type="button" className="btn" autoFocus={danger} onClick={onClose}>{cancel}</button>
          <button className={`btn ${danger ? 'danger' : 'primary'}`}>{action}</button>
        </div>
      </form>
    </dialog>
  )
}

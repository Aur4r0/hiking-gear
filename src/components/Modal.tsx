import { useEffect, useRef, type ReactNode } from 'react'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  size?: 'md' | 'lg'
  children: ReactNode
}

/** 参考原型 .modal-backdrop / .modal-card 的移植。Esc、遮罩点击、右上角都能关。 */
export default function Modal({ open, onClose, title, size = 'md', children }: Props) {
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (!cardRef.current?.contains(event.target as Node)) onClose()
      }}
    >
      <div
        ref={cardRef}
        className={`modal-card ${size === 'lg' ? 'max-w-[740px]' : 'max-w-[560px]'}`}
      >
        <div className="mb-4 flex items-center justify-between pr-8">
          <h3 className="text-[19px] font-semibold text-ink">{title}</h3>
        </div>
        <button type="button" className="modal-close" onClick={onClose} aria-label="关闭">
          ✕
        </button>
        {children}
      </div>
    </div>
  )
}

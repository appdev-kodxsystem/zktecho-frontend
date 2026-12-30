import { useEffect, useId, useRef, useState, type CSSProperties, type ToggleEvent } from 'react'

/**
 * A panel attached to a button. It uses the browser's popover layer, so it is
 * never cut off by a modal or a scrolling table, and closes on Escape or an outside click.
 */
export function usePopover(height: number) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [style, setStyle] = useState<CSSProperties>({})

  function onBeforeToggle(e: ToggleEvent) {
    if (e.newState !== 'open' || !trigger.current) return
    const r = trigger.current.getBoundingClientRect()
    const below = window.innerHeight - r.bottom
    const up = below < height + 12 && r.top > below
    setStyle({
      minWidth: r.width,
      maxHeight: Math.min(height, (up ? r.top : below) - 12),
      ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
      ...(r.left > window.innerWidth / 2
        ? { right: document.documentElement.clientWidth - r.right }
        : { left: r.left }),
    })
  }

  const close = () => panel.current?.hidePopover()

  useEffect(() => {
    if (!open) return
    const onScroll = (e: Event) => {
      if (!panel.current?.contains(e.target as Node)) close()
    }
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  return {
    open,
    close,
    show: () => panel.current?.showPopover(),
    trigger: { ref: trigger, type: 'button' as const, popoverTarget: id },
    panel: {
      ref: panel,
      id,
      popover: 'auto' as const,
      style,
      onBeforeToggle,
      onToggle: (e: ToggleEvent) => setOpen(e.newState === 'open'),
    },
  }
}

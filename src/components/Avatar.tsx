import { initials } from '../lib/profile'

/** A round profile picture, or the person's initials when there is none. */
export function Avatar({ name, src, size = 36 }: { name: string; src: string | null; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>
      {src ? <img src={src} alt="" /> : initials(name)}
    </span>
  )
}

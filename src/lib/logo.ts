/** Turns an uploaded picture into a small image address that is safe to keep with the settings. */
const MAX_SIDE = 256
const MAX_BYTES = 150_000
export const MAX_UPLOAD = 15 * 1024 * 1024 // 15 MB: what a person may pick. It is shrunk before it is kept.
export const logoTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']

const read = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('Could not read that file.'))
    r.readAsDataURL(file)
  })

export async function readLogo(file: File): Promise<string> {
  if (!logoTypes.includes(file.type)) throw new Error('Use a PNG, JPG, WebP or SVG picture.')
  if (file.size > MAX_UPLOAD) throw new Error('That picture is too large. Use one under 15 MB.')
  const url = await read(file)
  // A small SVG shown through an image tag cannot run scripts, so it is kept as it is. A big one is turned into a small picture.
  if (file.type === 'image/svg+xml' && file.size <= MAX_BYTES) return url
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => reject(new Error('That does not look like a picture.'))
    i.src = url
  })
  const w = img.width || MAX_SIDE
  const h = img.height || MAX_SIDE
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  const out = canvas.toDataURL('image/png')
  if (out.length * 0.75 > MAX_BYTES) throw new Error('That picture is too detailed. Use a simpler logo.')
  return out
}

/** Only addresses made by `readLogo` are ever shown. */
export const isLogo = (v: unknown): v is string => typeof v === 'string' && /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(v)

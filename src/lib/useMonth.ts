import { useSearchParams } from 'react-router-dom'
import { months } from '../data/mock'

/** The chosen month, kept in the URL so links and the back button hold it. */
export function useMonth() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('month')
  const month = asked && months.includes(asked) ? asked : months[0]
  const setMonth = (m: string) =>
    setParams((p) => {
      p.set('month', m)
      return p
    }, { replace: true })
  return { month, months, setMonth }
}

import { Link } from 'react-router-dom'
import { PageHead } from '../components/ui'

export function NotFound({ what = 'page' }: { what?: string }) {
  return (
    <>
      <PageHead title={`This ${what} does not exist`} sub="The link may be old or mistyped." />
      <Link className="btn" to="/">Go to today</Link>
    </>
  )
}

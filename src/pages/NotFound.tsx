import { Link } from 'react-router-dom'
import { PageHead } from '../components/ui'
import { useStore } from '../store'

export function NotFound({ what = 'page' }: { what?: string }) {
  const { isManager } = useStore()
  return (
    <>
      <PageHead title={`This ${what} does not exist`} sub="The link may be old or mistyped." />
      <Link className="btn" to={isManager ? '/' : '/me'}>{isManager ? 'Go to today' : 'Go to my attendance'}</Link>
    </>
  )
}

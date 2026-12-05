import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Logo from '../components/Logo'
import { PageTransition } from '../components/MotionPrimitives'

export default function NotFound() {
  return (
    <PageTransition>
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
        <Logo />
        <p className="mt-8 font-display text-6xl font-extrabold text-primary">404</p>
        <h1 className="mt-2 text-2xl font-bold text-heading">Page not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          We couldn't find that page. It may have moved or never existed.
        </p>
        <Link to="/" className="btn-primary mt-7">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </PageTransition>
  )
}

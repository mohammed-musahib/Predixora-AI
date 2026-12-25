import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { BrandLogo } from '../components/layout/AppShell'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export function LoginPage() {
  const { login } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim().includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      notify('Signed in successfully.', 'success')
      navigate(from, { replace: true })
    } catch (err) {
      setError(err.message || 'Unable to sign in. Check your credentials.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-paper">
      {/* Left dark-navy briefing rail */}
      <aside className="hidden lg:flex lg:col-span-5 bg-navy text-white p-12 flex-col justify-between">
        <BrandLogo to="/" inverted />
        <div className="space-y-4 max-w-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-copper">
            Operational Access
          </p>
          <h2 className="font-display text-3xl font-bold leading-tight">
            Predict Smarter. Maintain Better.
          </h2>
          <p className="text-sm text-[#B5C4CF] leading-relaxed">
            Sign in to monitor equipment records, upload hourly IoT telemetry logs, run 24-hour failure forecasts, and inspect model diagnostics.
          </p>
        </div>
        <p className="text-xs text-[#7D95A7]">
          Protected by salted bcrypt password hashing and JWT bearer sessions.
        </p>
      </aside>

      {/* Right minimal form */}
      <main className="lg:col-span-7 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden mb-4">
            <BrandLogo to="/" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">Sign in to your account</h1>
            <p className="text-sm text-muted mt-1">Enter your workspace email and password to continue.</p>
          </div>

          <form onSubmit={handleSubmit} className="panel p-6 sm:p-7 space-y-4" noValidate>
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft px-3 py-2.5 text-xs text-danger">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="label-field">Email address</label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                className="input-field"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="login-password" className="label-field">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="input-field pr-10"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-navy w-full py-2.5 mt-2">
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
            </button>
          </form>

          <p className="text-sm text-muted">
            New to PREDIXORA AI?{' '}
            <Link to="/register" className="font-semibold text-copper hover:text-copper-hover">
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

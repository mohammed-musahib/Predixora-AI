import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { BrandLogo } from '../components/layout/AppShell'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export function RegisterPage() {
  const { register } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    organization: '',
    password: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.full_name.trim().length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }
    if (!form.email.trim().includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    setSubmitting(true)
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        organization: form.organization.trim() || undefined,
        password: form.password,
      })
      notify('Account created. Welcome to PREDIXORA AI.', 'success')
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Unable to create account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-paper">
      <aside className="hidden lg:flex lg:col-span-5 bg-navy text-white p-12 flex-col justify-between">
        <BrandLogo to="/" inverted />
        <div className="space-y-4 max-w-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-copper">
            Create Workspace
          </p>
          <h2 className="font-display text-3xl font-bold leading-tight">
            Know your machines before they fail.
          </h2>
          <p className="text-sm text-[#B5C4CF] leading-relaxed">
            Each account gets isolated equipment storage, sensor CSV history, prediction audit logs, and downloadable PDF health reports.
          </p>
        </div>
        <p className="text-xs text-[#7D95A7]">
          Exact 5-feature Random Forest pipeline backed by FastAPI and PostgreSQL.
        </p>
      </aside>

      <main className="lg:col-span-7 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden mb-4">
            <BrandLogo to="/" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">Create your account</h1>
            <p className="text-sm text-muted mt-1">Set up your predictive maintenance workspace.</p>
          </div>

          <form onSubmit={handleSubmit} className="panel p-6 sm:p-7 space-y-4" noValidate>
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft px-3 py-2.5 text-xs text-danger">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="reg-name" className="label-field">Full name</label>
              <input
                id="reg-name"
                type="text"
                required
                className="input-field"
                placeholder="Mohammed Musahib"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="label-field">Email address</label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                className="input-field"
                placeholder="name@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="reg-org" className="label-field">Organization <span className="text-muted font-normal">(optional)</span></label>
              <input
                id="reg-org"
                type="text"
                className="input-field"
                placeholder="Reliability Engineering"
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="label-field">Password</label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  className="input-field pr-10"
                  placeholder="Minimum 8 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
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

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 mt-2">
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Creating account...' : 'Create account'}</span>
            </button>
          </form>

          <p className="text-sm text-muted">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-navy hover:text-copper">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

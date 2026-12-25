import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, Loader2, LogOut, Save, User } from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'

export function ProfilePage() {
  const { user, setUser, logout } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()

  const [profile, setProfile] = useState({
    full_name: user?.full_name || '',
    organization: user?.organization || '',
  })
  const [pw, setPw] = useState({ current_password: '', new_password: '' })
  const [showPw, setShowPw] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPw, setSavingPw] = useState(false)

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      const updated = await api.updateProfile({
        full_name: profile.full_name.trim(),
        organization: profile.organization.trim() || null,
      })
      setUser(updated)
      notify('Profile updated.', 'success')
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSavePassword = async (e) => {
    e.preventDefault()
    setSavingPw(true)
    try {
      await api.changePassword(pw)
      setPw({ current_password: '', new_password: '' })
      notify('Password updated successfully.', 'success')
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSavingPw(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    notify('Signed out.', 'info')
    navigate('/login')
  }

  return (
    <AppShell
      title="Profile & Settings"
      subtitle="Manage account details, password security, and active session"
    >
      <div className="grid lg:grid-cols-2 gap-6 max-w-4xl">
        <form onSubmit={handleSaveProfile} className="panel p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-line">
            <User className="w-4 h-4 text-navy" />
            <h2 className="font-display text-base font-bold text-ink">Profile Details</h2>
          </div>

          <div>
            <label className="label-field" htmlFor="p-email">Email Address</label>
            <input id="p-email" className="input-field bg-paper text-muted" value={user?.email || ''} disabled />
          </div>

          <div>
            <label className="label-field" htmlFor="p-name">Full Name</label>
            <input
              id="p-name"
              required
              minLength={2}
              className="input-field"
              value={profile.full_name}
              onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
            />
          </div>

          <div>
            <label className="label-field" htmlFor="p-org">Organization</label>
            <input
              id="p-org"
              className="input-field"
              placeholder="Reliability Engineering"
              value={profile.organization}
              onChange={(e) => setProfile({ ...profile, organization: e.target.value })}
            />
          </div>

          <p className="text-xs text-muted font-mono">
            Role: {user?.role} · Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
          </p>

          <button type="submit" disabled={savingProfile} className="btn-navy">
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Profile
          </button>
        </form>

        <div className="space-y-6">
          <form onSubmit={handleSavePassword} className="panel p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-copper" />
                <h2 className="font-display text-base font-bold text-ink">Security</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="text-xs text-muted hover:text-ink inline-flex items-center gap-1"
              >
                {showPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPw ? 'Hide' : 'Show'}
              </button>
            </div>

            <div>
              <label className="label-field" htmlFor="pw-cur">Current Password</label>
              <input
                id="pw-cur"
                type={showPw ? 'text' : 'password'}
                required
                className="input-field"
                value={pw.current_password}
                onChange={(e) => setPw({ ...pw, current_password: e.target.value })}
              />
            </div>

            <div>
              <label className="label-field" htmlFor="pw-new">New Password (minimum 8 characters)</label>
              <input
                id="pw-new"
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                className="input-field"
                value={pw.new_password}
                onChange={(e) => setPw({ ...pw, new_password: e.target.value })}
              />
            </div>

            <button type="submit" disabled={savingPw} className="btn-outline">
              {savingPw ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              Update Password
            </button>
          </form>

          <div className="panel p-6 flex items-center justify-between gap-4 border-danger-border">
            <div>
              <h3 className="font-display text-sm font-bold text-ink">Sign out</h3>
              <p className="text-xs text-muted mt-0.5">Ends your active JWT session in this browser.</p>
            </div>
            <button onClick={handleLogout} className="btn-danger-outline shrink-0">
              <LogOut className="w-4 h-4" />
              Log out
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  )
}

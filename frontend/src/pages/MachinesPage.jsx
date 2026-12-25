import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  BrainCircuit,
  Cpu,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { EmptyState, LoadingState, Modal, StatusBadge } from '../components/ui'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'

const INITIAL_FORM = {
  name: '',
  asset_code: '',
  machine_type: 'Industrial Motor',
  location: '',
  status: 'healthy',
  description: '',
}

const STATUS_FILTERS = ['all', 'healthy', 'warning', 'critical', 'offline']

export function MachinesPage() {
  const { notify } = useToast()
  const [machines, setMachines] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [form, setForm] = useState(INITIAL_FORM)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const data = await api.listMachines()
      setMachines(data)
    } catch (err) {
      notify(err.message || 'Could not load machines.', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return machines.filter((m) => {
      const matchesStatus = statusFilter === 'all' || m.status === statusFilter
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.asset_code.toLowerCase().includes(q) ||
        (m.location || '').toLowerCase().includes(q) ||
        m.machine_type.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [machines, search, statusFilter])

  const openCreate = () => {
    setEditing(null)
    setForm(INITIAL_FORM)
    setModalOpen(true)
  }

  const openEdit = (m) => {
    setEditing(m)
    setForm({
      name: m.name,
      asset_code: m.asset_code,
      machine_type: m.machine_type,
      location: m.location || '',
      status: m.status,
      description: m.description || '',
    })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        ...form,
        location: form.location.trim() || null,
        description: form.description.trim() || null,
      }
      if (editing) {
        await api.updateMachine(editing.id, payload)
        notify('Machine details updated.', 'success')
      } else {
        await api.createMachine(payload)
        notify('Machine added to registry.', 'success')
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      notify(err.message || 'Save failed.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setSaving(true)
    try {
      await api.deleteMachine(deleting.id)
      notify(`Deleted '${deleting.name}'.`, 'info')
      setDeleting(null)
      await load()
    } catch (err) {
      notify(err.message || 'Delete failed.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppShell
      title="Machines"
      subtitle="Equipment registry, locations, monitoring statuses, and sensor counts"
      actions={
        <button onClick={openCreate} className="btn-primary text-xs sm:text-sm">
          <Plus className="w-4 h-4" />
          Add Machine
        </button>
      }
    >
      {loading ? (
        <LoadingState label="Loading equipment registry..." />
      ) : machines.length === 0 ? (
        <EmptyState
          icon={Cpu}
          title="No equipment registered"
          description="Add your first industrial motor, pump, or compressor to start tracking sensor logs and failure forecasts."
          action={
            <button onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" /> Add first machine
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Search + Status Filter Toolbar */}
          <div className="panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                className="input-field pl-9 py-2"
                placeholder="Search ID, name, type, or location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search machines"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize border transition-colors ${
                    statusFilter === st
                      ? 'bg-navy text-white border-navy'
                      : 'bg-surface text-muted border-line hover:text-ink hover:border-[#C5CBD2]'
                  }`}
                >
                  {st === 'critical' ? 'Alert' : st}
                </button>
              ))}
            </div>
          </div>

          {/* Equipment Table */}
          <div className="panel overflow-hidden">
            {filtered.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted">
                No machines match your current search or status filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="bg-[#FAF9F6] border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="py-3 px-4">Machine ID</th>
                      <th className="py-3 px-4">Name &amp; Type</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Readings</th>
                      <th className="py-3 px-4">Last Sensor Update</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((m) => (
                      <tr key={m.id} className="hover:bg-[#FAF9F6] transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-navy whitespace-nowrap">
                          {m.asset_code}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => setViewing(m)}
                            className="font-semibold text-ink hover:text-copper text-left"
                          >
                            {m.name}
                          </button>
                          <p className="text-xs text-muted">{m.machine_type}</p>
                        </td>
                        <td className="py-3.5 px-4 text-muted whitespace-nowrap">
                          {m.location || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={m.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs text-ink tabular">
                          {m.reading_count}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-muted whitespace-nowrap">
                          {m.last_reading_at ? new Date(m.last_reading_at).toLocaleString() : 'No readings yet'}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              to={`/sensors?machine=${m.id}`}
                              className="p-1.5 rounded hover:bg-paper text-muted hover:text-navy transition-colors"
                              title="Sensor Monitor"
                              aria-label={`Monitor ${m.name}`}
                            >
                              <Activity className="w-4 h-4" />
                            </Link>
                            <Link
                              to={`/predict?machine=${m.id}`}
                              className="p-1.5 rounded hover:bg-copper-soft text-muted hover:text-copper transition-colors"
                              title="Run AI Prediction"
                              aria-label={`Predict ${m.name}`}
                            >
                              <BrainCircuit className="w-4 h-4" />
                            </Link>
                            <button
                              onClick={() => openEdit(m)}
                              className="p-1.5 rounded hover:bg-paper text-muted hover:text-ink transition-colors"
                              title="Edit"
                              aria-label={`Edit ${m.name}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleting(m)}
                              className="p-1.5 rounded hover:bg-danger-soft text-muted hover:text-danger transition-colors"
                              title="Delete"
                              aria-label={`Delete ${m.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-xs text-muted">
            Showing {filtered.length} of {machines.length} registered machine{machines.length !== 1 ? 's' : ''}.
          </p>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Register Equipment'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label-field" htmlFor="m-name">Machine Name</label>
              <input
                id="m-name"
                required
                className="input-field"
                placeholder="Conveyor Motor A1"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field" htmlFor="m-code">Machine ID (Asset Code)</label>
              <input
                id="m-code"
                required
                className="input-field font-mono uppercase"
                placeholder="MTR-A1"
                value={form.asset_code}
                onChange={(e) => setForm({ ...form, asset_code: e.target.value })}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label-field" htmlFor="m-type">Machine Type</label>
              <input
                id="m-type"
                required
                className="input-field"
                value={form.machine_type}
                onChange={(e) => setForm({ ...form, machine_type: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field" htmlFor="m-status">Monitoring Status</label>
              <select
                id="m-status"
                className="input-field"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="healthy">Healthy</option>
                <option value="warning">Warning</option>
                <option value="critical">Alert</option>
                <option value="offline">Offline</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-field" htmlFor="m-loc">Location</label>
            <input
              id="m-loc"
              className="input-field"
              placeholder="Warehouse Bay 3"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>

          <div>
            <label className="label-field" htmlFor="m-desc">Notes (optional)</label>
            <textarea
              id="m-desc"
              rows={3}
              className="input-field"
              placeholder="Operating load, maintenance schedule, or motor specification..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Machine'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Details Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? `${viewing.name} (${viewing.asset_code})` : ''}
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <span className="text-muted">Monitoring status</span>
              <StatusBadge status={viewing.status} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Type', viewing.machine_type],
                ['Location', viewing.location || '—'],
                ['Readings Stored', viewing.reading_count],
                ['Predictions Run', viewing.prediction_count],
              ].map(([k, v]) => (
                <div key={k} className="panel-muted p-3">
                  <p className="text-[11px] text-muted">{k}</p>
                  <p className="font-semibold text-ink mt-0.5 tabular">{v}</p>
                </div>
              ))}
            </div>
            {viewing.description && (
              <div className="panel-muted p-3">
                <p className="text-[11px] text-muted mb-1">Description</p>
                <p className="text-ink text-xs leading-relaxed">{viewing.description}</p>
              </div>
            )}
            <p className="text-xs text-muted font-mono">
              Registered: {new Date(viewing.created_at).toLocaleString()}
            </p>
          </div>
        )}
      </Modal>

      {/* Delete Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete equipment record?"
      >
        {deleting && (
          <div className="space-y-4">
            <p className="text-sm text-muted leading-relaxed">
              Deleting <strong className="text-ink">{deleting.name}</strong> ({deleting.asset_code}) permanently removes all associated sensor readings and prediction history.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleting(null)} className="btn-outline">Cancel</button>
              <button onClick={handleDelete} disabled={saving} className="btn-danger-outline">
                {saving ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  )
}

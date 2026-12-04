import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FilePlus2, LogOut, Moon, Search, Sun, UserRound } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { formsAPI } from '../services/api'
import toast from 'react-hot-toast'
import FormsList from '../components/builder/FormsList'
import FormEditor from '../components/builder/FormEditor'
import './Admin.css'

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [forms, setForms] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeForm, setActiveForm] = useState(null)
  const [theme, setTheme] = useState(() => localStorage.getItem('fc_theme') || 'light')
  const [search, setSearch] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('fc_theme', theme)
  }, [theme])

  const loadForms = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const r = await formsAPI.list()
      setForms(r.data)
    } catch (err) {
      console.error('Failed to load forms', err)
      setLoadError(err.response?.data?.error || err.message || 'Failed to load forms')
      toast.error('Failed to load forms')
    } finally { setLoading(false) }
  }

  useEffect(() => { loadForms() }, [])

  const createForm = async template => {
    try {
      const r = await formsAPI.create({
        title: template?.title || 'Untitled Form',
        description: template?.description || '',
        fields_json: template?.fields?.map((field, index) => ({ ...field, id: `f_${Date.now()}_${index}` })) || [],
      })
      toast.success(template ? `${template.name} form created` : 'New form created!')
      setForms(prev => [r.data, ...prev])
      setActiveForm(r.data)
    } catch { toast.error('Failed to create form') }
  }

  const deleteForm = async slug => {
    if (!window.confirm('Delete this form and all its responses?')) return
    try {
      await formsAPI.remove(slug)
      toast.success('Form deleted')
      setForms(prev => prev.filter(form => form.slug !== slug))
      if (activeForm?.slug === slug) setActiveForm(null)
    } catch { toast.error('Failed to delete') }
  }

  const duplicateForm = async slug => {
    try {
      const r = await formsAPI.duplicate(slug)
      toast.success('Form duplicated!')
      setForms(prev => [r.data, ...prev])
      return r.data
    } catch { toast.error('Failed to duplicate') }
  }

  const doLogout = () => { logout(); navigate('/') }
  const copyFormLink = async slug => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/f/${slug}`)
      toast.success('Public form link copied')
    } catch { toast.error('Could not copy the form link') }
  }

  return (
    <div className="admin-layout min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      {activeForm ? (
        <FormEditor
          key={activeForm.slug}
          formSlug={activeForm.slug}
          onBack={() => setActiveForm(null)}
          onDelete={() => deleteForm(activeForm.slug)}
          onDuplicate={async () => { await duplicateForm(activeForm.slug) }}
          onUpdate={updated => {
            setForms(prev => prev.map(form => form.slug === updated.slug ? { ...form, ...updated } : form))
            setActiveForm(prev => ({ ...prev, ...updated }))
          }}
        />
      ) : (
        <header className="hub-topbar">
          <button className="hub-brand" onClick={() => setActiveForm(null)} aria-label="FormCraft home">
            <span className="brand-icon"><FilePlus2 size={17} /></span>
            <span>FormCraft</span>
          </button>
          <label className="hub-search">
            <Search size={16} />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search forms..." aria-label="Search forms" />
            <kbd>/</kbd>
          </label>
          <div className="hub-top-actions">
            <button className="btn btn-ghost btn-icon btn-sm" title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} aria-label="Toggle theme" onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="hub-profile-wrap">
              <button className="hub-profile" onClick={() => setProfileOpen(open => !open)} aria-expanded={profileOpen}>
                <span className="user-avatar">{(user?.display_name || user?.username || '?')[0].toUpperCase()}</span>
                <span className="hub-profile-name">{user?.display_name || user?.username}</span>
                <UserRound size={14} />
              </button>
              {profileOpen && (
                <div className="hub-profile-menu">
                  <span className="hub-profile-email">@{user?.username}</span>
                  <button onClick={doLogout}><LogOut size={14} /> Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {!activeForm && (
        <main className="admin-main">
          <FormsList
            forms={forms}
            loading={loading}
            loadError={loadError}
            search={search}
            onRetry={loadForms}
            onSelect={setActiveForm}
            onCreate={createForm}
            onDelete={deleteForm}
            onDuplicate={duplicateForm}
            onPreview={slug => window.open(`/f/${slug}`, '_blank', 'noopener,noreferrer')}
            onShare={copyFormLink}
          />
        </main>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, Copy, MoreHorizontal, Palette, QrCode, Share2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { formsAPI } from '../../services/api'
import AnalyticsPanel from '../analytics/AnalyticsPanel'
import ResponsesPanel from '../responses/ResponsesPanel'
import EmbedModal from '../shared/EmbedModal'
import QRModal from '../shared/QRModal'
import FormBuilder from './FormBuilder'
import SettingsPanel from './SettingsPanel'
import './FormEditor.css'

const TABS = [
  { id: 'builder', label: 'Builder' },
  { id: 'responses', label: 'Responses' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'settings', label: 'Settings' },
]
const ACCENTS = [
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Rose', value: '#f43f5e' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Slate', value: '#64748b' },
]

export default function FormEditor({ formSlug, onBack, onDelete, onDuplicate, onUpdate }) {
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('builder')
  const [saving, setSaving] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const [showEmbed, setShowEmbed] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showTheme, setShowTheme] = useState(false)
  const [themeSaving, setThemeSaving] = useState(false)
  const [themeColor, setThemeColor] = useState('#6366f1')
  const [respCount, setRespCount] = useState(0)
  const [builderDraft, setBuilderDraft] = useState(null)
  const [builderDirty, setBuilderDirty] = useState(false)
  const [saveStatus, setSaveStatus] = useState('saved')
  const [restoredDraft, setRestoredDraft] = useState(false)
  const autosaveTimer = useRef(null)
  const draftKey = `fc_builder_draft_${formSlug}`

  useEffect(() => {
    setLoading(true)
    setRestoredDraft(false)
    setBuilderDraft(null)
    setBuilderDirty(false)
    setSaveStatus('saved')
    formsAPI.get(formSlug)
      .then(r => {
        let nextForm = r.data
        try {
          const stored = JSON.parse(localStorage.getItem(draftKey) || 'null')
          if (stored?.draft) {
            nextForm = { ...nextForm, ...stored.draft }
            setBuilderDraft(stored.draft)
            setBuilderDirty(true)
            setSaveStatus('unsaved')
            setRestoredDraft(true)
            toast('Restored unsaved draft')
          }
        } catch {
          localStorage.removeItem(draftKey)
        }
        setForm(nextForm)
        setThemeColor(nextForm.branding?.primary_color || '#6366f1')
        setRespCount(r.data.response_count || 0)
        onUpdate?.(r.data)
      })
      .catch(() => toast.error('Failed to load form'))
      .finally(() => setLoading(false))
  }, [formSlug])

  const saveForm = async (updates, options = {}) => {
    setSaving(true)
    setSaveStatus('saving')
    try {
      const r = await formsAPI.update(formSlug, updates)
      setForm(r.data)
      onUpdate?.(r.data)
      setBuilderDirty(false)
      setSaveStatus('saved')
      setRestoredDraft(false)
      localStorage.removeItem(draftKey)
      if (!options.silent) toast.success('Form saved successfully')
      return r.data
    } catch (err) {
      setSaveStatus('unsaved')
      toast.error(err.response?.data?.error || 'Failed to save form')
      throw err
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current)
      autosaveTimer.current = null
    }
    if (builderDirty && builderDraft) {
      setSaveStatus('unsaved')
      localStorage.setItem(draftKey, JSON.stringify({ draft: builderDraft, saved_at: Date.now() }))
      autosaveTimer.current = setTimeout(() => {
        saveForm(builderDraft, { silent: true }).catch(() => {})
        autosaveTimer.current = null
      }, 2500)
    }
    return () => {
      if (autosaveTimer.current) {
        clearTimeout(autosaveTimer.current)
        autosaveTimer.current = null
      }
    }
  }, [builderDraft, builderDirty])

  useEffect(() => {
    const warn = event => {
      if (!builderDirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [builderDirty])

  const formLink = `${window.location.origin}/f/${formSlug}`

  const copyLink = async () => {
    await navigator.clipboard.writeText(formLink)
    toast.success('Public form link copied')
  }

  const ensureSaved = async () => {
    if (builderDirty && builderDraft) return saveForm(builderDraft, { silent: true })
    return form
  }

  const handleTabClick = async id => {
    if (tab === 'builder' && id !== 'builder') await ensureSaved().catch(() => null)
    setTab(id)
  }

  const openPreview = async () => {
    await ensureSaved().catch(() => null)
    window.open(formLink, '_blank')
  }

  const updateTheme = async updates => {
    setThemeSaving(true)
    try {
      const payload = new FormData()
      if (updates.primary_color) payload.append('primary_color', updates.primary_color)
      if (updates.banner) payload.append('banner', updates.banner)
      const r = await formsAPI.updateBranding(formSlug, payload)
      setForm(previous => ({ ...previous, branding: r.data }))
      onUpdate?.({ ...form, branding: r.data })
      if (updates.primary_color) setThemeColor(updates.primary_color)
      toast.success('Theme updated')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update theme')
    } finally {
      setThemeSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="fe-loading">
        <svg className="spinner" viewBox="0 0 24 24" width="36" height="36"><circle cx="12" cy="12" r="10" fill="none" stroke="var(--primary)" strokeWidth="3" strokeDasharray="30 70" strokeLinecap="round" /></svg>
      </div>
    )
  }

  if (!form) return null

  return (
    <div className="form-editor">
      <div className="fe-topbar">
        <div className="fe-studio-row">
          <div className="fe-studio-left">
            <button className="fe-back-button" onClick={onBack}><ArrowLeft size={16} /><span>Forms</span></button>
            <input
              className="fe-title-input"
              aria-label="Form title"
              value={builderDraft?.title ?? form.title}
              onChange={event => {
                const title = event.target.value
                setBuilderDraft(previous => ({ ...(previous || { description: form.description, fields_json: form.fields_json || [] }), title }))
                setBuilderDirty(true)
              }}
            />
            <span className={`saving-txt ${saveStatus}`}><Check size={13} />{saveStatus === 'saving' ? 'Saving' : saveStatus === 'unsaved' ? 'Unsaved' : 'Saved'}</span>
          </div>
          <div className="fe-tabs">
            {TABS.map(item => (
              <button key={item.id} className={`fe-tab ${tab === item.id ? 'active' : ''}`} onClick={() => handleTabClick(item.id)}>
                <span className="fe-tab-label">{item.label}</span>
                {item.id === 'responses' && respCount > 0 && <span className="badge badge-purple">{respCount}</span>}
              </button>
            ))}
          </div>
          <div className="fe-actions">
            <div className="fe-theme-wrap">
              <button className={`btn btn-outline btn-sm ${showTheme ? 'theme-open' : ''}`} onClick={() => setShowTheme(value => !value)} aria-expanded={showTheme}><Palette size={14} /> Theme</button>
              {showTheme && (
                <div className="fe-theme-popover">
                  <div className="fe-theme-heading"><strong>Form theme</strong><small>Customize your public form</small></div>
                  <span className="fe-theme-label">ACCENT COLOR</span>
                  <div className="fe-accent-swatches">
                    {ACCENTS.map(accent => (
                      <button
                        key={accent.name}
                        className={themeColor.toLowerCase() === accent.value ? 'active' : ''}
                        style={{ '--swatch': accent.value }}
                        title={accent.name}
                        aria-label={`${accent.name} accent`}
                        disabled={themeSaving}
                        onClick={() => updateTheme({ primary_color: accent.value })}
                      />
                    ))}
                  </div>
                  <label className="fe-banner-picker">
                    <span><strong>Cover banner</strong><small>{form.branding?.banner_url ? 'Replace the current banner' : 'Add an image to your form'}</small></span>
                    <input type="file" accept="image/*" disabled={themeSaving} onChange={event => {
                      const banner = event.target.files?.[0]
                      if (banner) updateTheme({ banner })
                      event.target.value = ''
                    }} />
                    <span className="btn btn-outline btn-sm">{themeSaving ? 'Saving...' : 'Choose image'}</span>
                  </label>
                  {form.branding?.banner_url && <img className="fe-banner-thumb" src={form.branding.banner_url} alt="Current form cover" />}
                </div>
              )}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={openPreview}>Preview</button>
            <button className="btn btn-primary btn-sm" onClick={() => setShowShare(true)}><Share2 size={14} /> Share</button>
            <div className="fe-menu-wrap">
              <button className="btn btn-ghost btn-icon btn-sm" aria-label="More form actions" onClick={() => setShowMenu(value => !value)}><MoreHorizontal size={17} /></button>
              {showMenu && (
                <div className="fe-menu">
                  <button onClick={() => { setShowMenu(false); onDuplicate() }}><Copy size={14} /> Duplicate</button>
                  <button className="danger-menu-item" onClick={() => { setShowMenu(false); onDelete() }}><X size={14} /> Delete form</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="fe-content">
        {tab === 'builder' && <FormBuilder form={form} onSave={saveForm} saving={saving} onDraftChange={setBuilderDraft} onDirtyChange={setBuilderDirty} titleOverride={builderDraft?.title} initialDirty={restoredDraft} />}
        {tab === 'responses' && <ResponsesPanel form={form} onCountChange={count => {
          setRespCount(count)
          onUpdate?.({ ...form, response_count: count })
        }} />}
        {tab === 'analytics' && <AnalyticsPanel formSlug={formSlug} />}
        {tab === 'settings' && <SettingsPanel form={form} onSave={updater => {
          setForm(prev => {
            const next = typeof updater === 'function' ? updater(prev) : updater
            onUpdate?.(next)
            return next
          })
        }} onDelete={onDelete} />}
      </div>

      {showShare && (
        <div className="modal-backdrop" onClick={event => event.target === event.currentTarget && setShowShare(false)}>
          <div className="modal-box card share-modal">
            <div className="modal-header">
              <div><h2>Share your form</h2><p>Anyone with the link can submit a response.</p></div>
              <button className="btn btn-ghost btn-icon btn-sm" aria-label="Close share dialog" onClick={() => setShowShare(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <label className="label" htmlFor="public-form-link">Public link</label>
              <div className="share-modal-link-row">
                <input id="public-form-link" className="input" value={formLink} readOnly />
                <button className="btn btn-primary btn-sm" onClick={copyLink}><Copy size={14} /> Copy link</button>
              </div>
              <div className="share-tools">
                <button className="share-tool" onClick={() => { setShowShare(false); setShowQR(true) }}><QrCode size={18} /><span><strong>QR code</strong><small>Download or share a scannable code</small></span><ChevronDown size={14} /></button>
                <button className="share-tool" onClick={() => { setShowShare(false); setShowEmbed(true) }}><code>&lt;/&gt;</code><span><strong>Embed snippet</strong><small>Add this form to your website</small></span><ChevronDown size={14} /></button>
              </div>
            </div>
          </div>
        </div>
      )}
      {showQR && <QRModal formSlug={formSlug} onClose={() => setShowQR(false)} />}
      {showEmbed && <EmbedModal formSlug={formSlug} onClose={() => setShowEmbed(false)} />}
    </div>
  )
}

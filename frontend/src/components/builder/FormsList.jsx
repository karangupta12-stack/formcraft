import { useState } from 'react'
import { Copy, ExternalLink, FilePlus2, MessageSquareText, MoreHorizontal, Pencil, Share2, Trash2 } from 'lucide-react'
import { TEMPLATES } from './TemplatesModal'
import './FormsList.css'

const STARTERS = [
  { templateId: 'event-rsvp', title: 'Event Registration', description: 'Manage guests and event preferences.', color: 'violet', icon: MessageSquareText },
  { templateId: 'quiz', title: 'Knowledge Check', description: 'Build a quiz or quick assessment.', color: 'blue', icon: FilePlus2 },
  { templateId: 'feedback', title: 'Feedback Survey', description: 'Collect opinions and measure satisfaction.', color: 'rose', icon: MessageSquareText },
]

export default function FormsList({ forms, loading, loadError, search, onRetry, onSelect, onCreate, onDelete, onDuplicate, onPreview, onShare }) {
  const [menuSlug, setMenuSlug] = useState(null)
  const filteredForms = forms.filter(form => `${form.title} ${form.description || ''}`.toLowerCase().includes(search.toLowerCase()))

  if (loading) return (
    <div className="fl-loading">
      <svg className="spinner" viewBox="0 0 24 24" width="36" height="36"><circle cx="12" cy="12" r="10" fill="none" stroke="var(--primary)" strokeWidth="3" strokeDasharray="30 70" strokeLinecap="round" /></svg>
    </div>
  )

  if (loadError) return (
    <div className="fl-error">
      <strong>Couldn’t load your forms</strong>
      <span>{loadError}</span>
      <button className="btn btn-outline btn-sm" onClick={onRetry}>Try again</button>
    </div>
  )

  return (
    <div className="fl-wrap">
      <section className="fl-start-section">
        <div className="fl-section-heading">
          <div><span className="fl-eyebrow">WORKSPACE</span><h1>Start a form</h1></div>
          <span className="fl-muted">Create something new or start from a template</span>
        </div>
        <div className="fl-starters">
          <button className="fl-starter-card fl-blank-card" onClick={() => onCreate()}>
            <span className="fl-starter-icon"><FilePlus2 size={20} /></span>
            <span><strong>Blank form</strong><small>Start with a clean canvas</small></span>
            <span className="fl-starter-plus">+</span>
          </button>
          {STARTERS.map(starter => {
            const Icon = starter.icon
            const template = TEMPLATES.find(item => item.id === starter.templateId)
            return (
              <button key={starter.templateId} className={`fl-starter-card ${starter.color}`} onClick={() => onCreate({ ...template, title: starter.title, name: starter.title })}>
                <span className="fl-starter-icon"><Icon size={19} /></span>
                <span><strong>{starter.title}</strong><small>{starter.description}</small></span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="fl-recent-section">
        <div className="fl-section-heading fl-recent-heading">
          <div><span className="fl-eyebrow">YOUR WORKSPACE</span><h2>Recent forms <span>{forms.length}</span></h2></div>
          <span className="fl-muted">{search ? `${filteredForms.length} matching` : 'Your latest work, all in one place'}</span>
        </div>
        {filteredForms.length ? (
          <div className="fl-grid">
            {filteredForms.map(form => {
              const fields = form.fields || form.fields_json || []
              return (
                <article key={form.slug} className={`fl-card ${menuSlug === form.slug ? 'menu-open' : ''}`} onClick={() => onSelect(form)}>
                  <div className="fl-mini-preview" aria-hidden="true">
                    <div className="fl-mini-sheet">
                      <div className="fl-mini-accent" />
                      <div className="fl-mini-title">{form.title || 'Untitled form'}</div>
                      {form.description && <div className="fl-mini-description">{form.description}</div>}
                      <div className="fl-mini-field">
                        <span>{fields[0]?.label || 'No questions added yet'}</span>
                        {fields[0] && <i />}
                      </div>
                      {fields[1]?.label && <div className="fl-mini-field fl-mini-field-secondary"><span>{fields[1].label}</span><i /></div>}
                    </div>
                  </div>
                  <div className="fl-card-body">
                    <div className="fl-card-title-row">
                      <h3 className="fl-card-title">{form.title || 'Untitled form'}</h3>
                      <div className="fl-menu-wrap">
                        <button className="fl-more" aria-label={`Actions for ${form.title}`} onClick={event => { event.stopPropagation(); setMenuSlug(menuSlug === form.slug ? null : form.slug) }}><MoreHorizontal size={18} /></button>
                        {menuSlug === form.slug && (
                          <div className="fl-action-menu" onClick={event => event.stopPropagation()}>
                            <button onClick={() => { setMenuSlug(null); onSelect(form) }}><Pencil size={14} /> Edit</button>
                            <button onClick={() => { setMenuSlug(null); onPreview(form.slug) }}><ExternalLink size={14} /> Preview</button>
                            <button onClick={() => { setMenuSlug(null); onShare(form.slug) }}><Share2 size={14} /> Share</button>
                            <button onClick={() => { setMenuSlug(null); onDuplicate(form.slug) }}><Copy size={14} /> Duplicate</button>
                            <button className="danger-menu-item" onClick={() => { setMenuSlug(null); onDelete(form.slug) }}><Trash2 size={14} /> Delete</button>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="fl-card-desc">{form.description || 'No description'}</p>
                    <div className="fl-card-meta">
                      <span className={`fl-status-pill ${form.status || 'draft'}`}><i />{form.status || 'draft'}</span>
                      <span>{form.response_count || 0} responses</span>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="fl-empty">
            <span className="fl-empty-icon"><Search size={20} /></span>
            <strong>{search ? 'No matching forms' : 'Your next great form starts here'}</strong>
            <p>{search ? 'Try another search term.' : 'Pick a starter above or create a blank form.'}</p>
          </div>
        )}
      </section>
    </div>
  )
}

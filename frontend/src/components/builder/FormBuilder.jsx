import { useEffect, useState } from 'react'
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Copy, GripVertical, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import FieldModal from './FieldModal'
import TemplatesModal from './TemplatesModal'
import './FormBuilder.css'

const FIELD_TYPES = [
  ['text', 'Short Text'], ['textarea', 'Long Text'], ['email', 'Email'], ['tel', 'Phone'],
  ['number', 'Number'], ['select', 'Dropdown'], ['radio', 'Multiple Choice'], ['checkbox', 'Checkboxes'],
  ['date', 'Date'], ['file', 'File Upload'], ['section', 'Section'], ['calculated', 'Calculated'],
]
const TYPE_LABEL = Object.fromEntries(FIELD_TYPES)
const DOCK_TYPES = ['text', 'textarea', 'email', 'select', 'radio', 'date', 'calculated']

export default function FormBuilder({ form, onSave, saving, onDraftChange, onDirtyChange, initialDirty = false, titleOverride }) {
  const [title, setTitle] = useState(form.title)
  const [desc, setDesc] = useState(form.description)
  const [fields, setFields] = useState(form.fields_json || [])
  const [editing, setEditing] = useState(null)
  const [showFM, setShowFM] = useState(false)
  const [showTpl, setShowTpl] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [selectedFieldId, setSelectedFieldId] = useState(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  useEffect(() => {
    setTitle(form.title)
    setDesc(form.description)
    setFields(form.fields_json || [])
    setSelectedFieldId(null)
    setDirty(initialDirty)
  }, [form.slug])

  useEffect(() => {
    if (titleOverride !== undefined) setTitle(titleOverride)
  }, [titleOverride])

  useEffect(() => {
    onDraftChange?.({ title, description: desc, fields_json: fields })
  }, [title, desc, fields, onDraftChange])

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  const mark = () => setDirty(true)
  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return
    const oldIndex = fields.findIndex(field => field.id === active.id)
    const newIndex = fields.findIndex(field => field.id === over.id)
    setFields(arrayMove(fields, oldIndex, newIndex))
    mark()
  }

  const updateField = (id, updates) => {
    setFields(previous => previous.map(field => field.id === id ? { ...field, ...updates } : field))
    mark()
  }

  const addField = (type, afterId = selectedFieldId) => {
    const id = `f_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const label = TYPE_LABEL[type] || 'Short Text'
    const choice = ['select', 'radio', 'checkbox'].includes(type)
    const field = {
      id,
      label,
      type,
      placeholder: '',
      required: !['calculated', 'section'].includes(type),
      options: choice ? ['Option 1', 'Option 2'] : [],
      ...(type === 'calculated' ? { formula: '', visible: true } : {}),
    }
    setFields(previous => {
      const index = previous.findIndex(item => item.id === afterId)
      const next = [...previous]
      next.splice(index < 0 ? next.length : index + 1, 0, field)
      return next
    })
    setSelectedFieldId(id)
    mark()
    requestAnimationFrame(() => document.getElementById(`field-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  const handleFieldSave = fieldData => {
    const id = editing?.id || `f_${Date.now()}`
    const savedField = { ...fieldData, id }
    setFields(previous => editing
      ? previous.map(field => field.id === editing.id ? savedField : field)
      : [...previous, savedField])
    setSelectedFieldId(id)
    setShowFM(false)
    setEditing(null)
    mark()
  }

  const deleteField = id => {
    if (!window.confirm('Remove this question?')) return
    const index = fields.findIndex(field => field.id === id)
    const nextFields = fields.filter(field => field.id !== id)
    setFields(nextFields)
    setSelectedFieldId(nextFields[Math.min(index, nextFields.length - 1)]?.id || null)
    mark()
  }

  const duplicateField = field => {
    const copy = { ...field, id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, label: `${field.label} copy` }
    setFields(previous => {
      const index = previous.findIndex(item => item.id === field.id)
      const next = [...previous]
      next.splice(index + 1, 0, copy)
      return next
    })
    setSelectedFieldId(copy.id)
    mark()
  }

  const useTemplate = template => {
    setTitle(template.title)
    setDesc(template.description)
    setFields(template.fields.map((field, index) => ({ ...field, id: field.id || `f_${Date.now()}_${index}` })))
    setSelectedFieldId(null)
    setShowTpl(false)
    mark()
    toast.success(`Template "${template.name}" loaded`)
  }

  const handleSave = async () => {
    if (fields.some(field => !field.label?.trim())) {
      toast.error('Every question needs a label')
      return
    }
    if (fields.some(field => ['select', 'radio', 'checkbox'].includes(field.type) && !(field.options || []).some(option => option.trim()))) {
      toast.error('Add at least one option to each choice field')
      return
    }
    if (fields.some(field => field.type === 'calculated' && !field.formula?.trim())) {
      toast.error('Calculated fields need a formula')
      return
    }
    const fieldsToSave = fields.map(field => ['select', 'radio', 'checkbox'].includes(field.type)
      ? { ...field, options: (field.options || []).filter(option => option.trim()) }
      : field)
    const saved = await onSave({ title, description: desc, fields_json: fieldsToSave })
    if (saved) {
      setFields(fieldsToSave)
      setDirty(false)
    }
  }

  return (
    <div className="form-builder">
      <section className="builder-canvas">
        <div className="builder-toolbar">
          <button className="btn btn-ghost btn-sm" onClick={() => setShowTpl(true)}>Templates</button>
          <div className="tb-right">
            {dirty && <span className="unsaved-state"><span className="unsaved-dot" /> Unsaved changes</span>}
            <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving || !dirty}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        <div className="builder-sheet">
          <div className="builder-meta">
            <div className="meta-bar" />
            <input className="meta-title" value={title} onChange={event => { setTitle(event.target.value); mark() }} placeholder="Form title" aria-label="Form title" />
            <textarea className="meta-desc" value={desc} onChange={event => { setDesc(event.target.value); mark() }} placeholder="Form description (optional)" rows={2} aria-label="Form description" />
          </div>

          <div className="fields-list">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={fields.map(field => field.id)} strategy={verticalListSortingStrategy}>
                {fields.map(field => (
                  <div className="builder-field-wrap" id={`field-${field.id}`} key={field.id}>
                    <SortableField
                      field={field}
                      selected={selectedFieldId === field.id}
                      onSelect={() => setSelectedFieldId(field.id)}
                      onChange={updates => updateField(field.id, updates)}
                      onDelete={() => deleteField(field.id)}
                      onDuplicate={() => duplicateField(field)}
                    />
                    {selectedFieldId === field.id && (
                      <div className="field-tool-dock" aria-label="Add question">
                        {DOCK_TYPES.map(type => (
                          <button key={type} onClick={() => addField(type, field.id)} title={`Add ${TYPE_LABEL[type]}`} aria-label={`Add ${TYPE_LABEL[type]}`}>
                            <Plus size={14} /><span>{TYPE_LABEL[type]}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </SortableContext>
            </DndContext>

            {fields.length === 0 && (
              <div className="fields-empty">
                <div className="empty-icon"><Plus size={22} /></div>
                <h3>No questions yet</h3>
                <p>Add your first question or pick a template.</p>
                <div className="empty-add-grid">
                  {DOCK_TYPES.slice(0, 4).map(type => <button key={type} onClick={() => addField(type, null)}>{TYPE_LABEL[type]}</button>)}
                </div>
              </div>
            )}
            <button className="btn-add-field" onClick={() => { setEditing(null); setShowFM(true) }}>
              <Plus size={16} /> Add question
            </button>
          </div>
        </div>
      </section>

      {showFM && <FieldModal field={editing} existingFields={fields} onSave={handleFieldSave} onClose={() => setShowFM(false)} />}
      {showTpl && <TemplatesModal onUse={useTemplate} onClose={() => setShowTpl(false)} />}
    </div>
  )
}

function SortableField({ field, selected, onSelect, onChange, onDelete, onDuplicate }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id })
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.55 : 1 }
  const supportsOptions = ['select', 'radio', 'checkbox'].includes(field.type)
  const noRequired = ['section', 'calculated'].includes(field.type)

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`field-row card ${selected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
      onClick={onSelect}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') onSelect() }}
      tabIndex={0}
    >
      <button className="field-drag" {...attributes} {...listeners} title="Drag to reorder" aria-label="Drag to reorder"><GripVertical size={17} /></button>
      <div className="field-card-content">
        <div className="field-card-heading">
          <div className="field-label-display">
            {field.type === 'section'
              ? <span className="field-section">{field.label}</span>
              : <><span className="field-label-txt">{field.label}</span>{field.required && <span className="required-star">*</span>}</>}
          </div>
          <span className="field-type-tag">{TYPE_LABEL[field.type] || field.type}</span>
        </div>
        <FieldPreview field={field} />
        {selected && (
          <div className="field-inline-editor" onClick={event => event.stopPropagation()}>
            <div className="field-inline-row">
              <label>Question label<input className="input" value={field.label || ''} onChange={event => onChange({ label: event.target.value })} /></label>
              <label>Field type
                <select className="select" value={field.type} onChange={event => {
                  const type = event.target.value
                  onChange({
                    type,
                    ...(['select', 'radio', 'checkbox'].includes(type) && !field.options?.length ? { options: ['Option 1', 'Option 2'] } : {}),
                    ...(['section', 'calculated'].includes(type) ? { required: false } : {}),
                  })
                }}>
                  {FIELD_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
            {!['section', 'calculated'].includes(field.type) && (
              <label className="field-placeholder-label">Placeholder
                <input className="input" value={field.placeholder || ''} onChange={event => onChange({ placeholder: event.target.value })} placeholder="Add a hint for respondents" />
              </label>
            )}
            {supportsOptions && (
              <label className="field-options-label">Options
                <textarea className="textarea" rows={3} value={(field.options || []).join('\n')} onChange={event => onChange({ options: event.target.value.split('\n') })} placeholder={'One option per line'} />
              </label>
            )}
            {field.type === 'calculated' && (
              <label className="field-placeholder-label">Formula
                <input className="input" value={field.formula || ''} onChange={event => onChange({ formula: event.target.value })} placeholder="{{field_id}} * 2" />
              </label>
            )}
            <div className="field-inline-footer">
              <label className={`field-required-toggle ${noRequired ? 'disabled' : ''}`}>
                <span>Required</span>
                <input type="checkbox" checked={Boolean(field.required)} disabled={noRequired} onChange={event => onChange({ required: event.target.checked })} />
              </label>
              <div className="field-inline-actions">
                <button className="btn btn-ghost btn-sm" onClick={onDuplicate} title="Duplicate question" aria-label="Duplicate question"><Copy size={15} /> Duplicate</button>
                <button className="btn btn-ghost btn-icon btn-sm danger-btn" onClick={onDelete} title="Delete question" aria-label="Delete question"><Trash2 size={15} /></button>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}

function FieldPreview({ field }) {
  if (field.type === 'section') return <div className="question-preview section-preview">Section description</div>
  if (field.type === 'calculated') return <div className="question-preview calculated-preview">Calculated response</div>
  if (field.type === 'select') return <select className="question-preview" disabled><option>{field.placeholder || 'Choose an option'}</option></select>
  if (field.type === 'textarea') return <textarea className="question-preview preview-textarea" disabled placeholder={field.placeholder || 'Long answer text'} />
  if (field.type === 'radio' || field.type === 'checkbox') {
    return <div className="question-preview preview-choices">{(field.options || []).slice(0, 3).map((option, index) => <span key={`${option}-${index}`}><input type={field.type === 'radio' ? 'radio' : 'checkbox'} disabled />{option || `Option ${index + 1}`}</span>)}</div>
  }
  if (field.type === 'file') return <div className="question-preview file-preview">Click to upload or drag a file</div>
  return <input className="question-preview" type={['email', 'tel', 'number', 'date'].includes(field.type) ? field.type : 'text'} disabled placeholder={field.placeholder || `Enter ${field.label?.toLowerCase?.() || 'your answer'}`} />
}

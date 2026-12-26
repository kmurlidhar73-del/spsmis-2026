import type { ReactNode } from 'react'

// =====================================================================
// One shared page frame for the simple masters (Bank, Funder, Program).
// It gives the same look as State Master: the Add / Edit form on the
// left, the Saved list with a search box on the right.
//
// A master page only supplies its fields, its list and its own save
// logic. Fonts, colours, panels and spacing live here, once.
// =====================================================================

type MasterLayoutProps = {
  breadcrumb: string
  title: string
  description: string

  formTitle: string
  formDescription: string
  fields: ReactNode
  editing: boolean
  saving: boolean
  busy: boolean
  onSubmit: () => void
  onClear: () => void
  onDelete?: () => void
  extraActions?: ReactNode
  // Optional: a row of buttons above the form and list (used by masters that
  // keep Add / Edit / Delete at the top), and "saveOnly" to show only the
  // Save button at the bottom of the form.
  topActions?: ReactNode
  saveOnly?: boolean
  // "green" = the software's green theme (instead of the blue one).
  theme?: 'blue' | 'green'
  error: string
  message: string

  listTitle: string
  listDescription: string
  listBody: ReactNode

  searchLabel: string
  searchPlaceholder: string
  searchValue: string
  onSearchChange: (value: string) => void
  searchDisabled: boolean
  countText: string
  hint: string
}

type MasterFieldProps = {
  id: string
  label: string
  required?: boolean
  note?: string
  children: ReactNode
}

export function MasterField({
  id,
  label,
  required,
  note,
  children,
}: MasterFieldProps) {
  return (
    <div className="mst-field">
      <label htmlFor={id}>
        {label} {required && <span className="mst-required">*</span>}
      </label>

      {children}

      {note && <p className="mst-field-note">{note}</p>}
    </div>
  )
}

export default function MasterLayout({
  breadcrumb,
  title,
  description,
  formTitle,
  formDescription,
  fields,
  editing,
  saving,
  busy,
  onSubmit,
  onClear,
  onDelete,
  extraActions,
  topActions,
  saveOnly,
  theme,
  error,
  message,
  listTitle,
  listDescription,
  listBody,
  searchLabel,
  searchPlaceholder,
  searchValue,
  onSearchChange,
  searchDisabled,
  countText,
  hint,
}: MasterLayoutProps) {
  return (
    <main className={theme === 'green' ? 'master-shell mst-green' : 'master-shell'}>
      <style>{layoutCss}</style>

      <div className="mst-container">
        <p className="mst-breadcrumb">{breadcrumb}</p>

        <h1 className="mst-page-heading">{title}</h1>

        <p className="mst-description">{description}</p>

        {topActions && <div className="mst-toolbar">{topActions}</div>}

        <div className="mst-layout">
          <form
            className="mst-panel"
            onSubmit={(event) => {
              event.preventDefault()
              onSubmit()
            }}
          >
            <header className="mst-panel-header">
              <h2 className="mst-panel-title">{formTitle}</h2>
              <p className="mst-panel-description">{formDescription}</p>
            </header>

            <div className="mst-form-body">
              <fieldset disabled={busy}>
                {fields}

                <div className="mst-actions">
                  <button type="submit" className="mst-button">
                    {saving
                      ? 'Saving...'
                      : editing
                        ? 'Save Changes'
                        : 'Save'}
                  </button>

                  {!saveOnly && (
                  <button
                    type="button"
                    className="mst-button mst-secondary"
                    onClick={onClear}
                  >
                    {editing ? 'Cancel Edit' : 'Clear'}
                  </button>
                  )}

                  {!saveOnly && editing && onDelete && (
                    <button
                      type="button"
                      className="mst-button mst-secondary"
                      onClick={onDelete}
                    >
                      Delete
                    </button>
                  )}

                  {extraActions}
                </div>

                <p className="mst-required-note">* Required fields</p>
              </fieldset>

              {error && (
                <p role="alert" className="mst-feedback mst-error">
                  {error}
                </p>
              )}

              <div role="status" aria-live="polite">
                {message && (
                  <p className="mst-feedback mst-success">{message}</p>
                )}
              </div>
            </div>
          </form>

          <section className="mst-panel" aria-label={listTitle}>
            <header className="mst-panel-header">
              <h2 className="mst-panel-title">{listTitle}</h2>
              <p className="mst-panel-description">{listDescription}</p>
            </header>

            <div
              className="mst-record-window"
              role="region"
              aria-label={listTitle}
              tabIndex={0}
            >
              {listBody}
            </div>

            <div className="mst-search">
              <label htmlFor="mst-search-box">{searchLabel}</label>

              <div className="mst-search-input">
                <svg
                  className="mst-search-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <path d="m16 16 4.5 4.5" />
                </svg>

                <input
                  id="mst-search-box"
                  type="search"
                  value={searchValue}
                  onChange={(event) => onSearchChange(event.target.value)}
                  placeholder={searchPlaceholder}
                  disabled={searchDisabled}
                />
              </div>

              <p className="mst-note" role="status">
                {countText}
              </p>

              <p className="mst-note">{hint}</p>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

const layoutCss = `
  .master-shell {
    --mst-navy: #142D4E;
    --mst-teal: #087F8C;
    --mst-background: #F4F7FB;
    --mst-surface: #FFFFFF;
    --mst-pale-blue: #E8EFF8;
    --mst-text: #243449;
    --mst-muted: #64748B;
    --mst-border: #D8E1EC;
    --mst-error: #B42318;

    min-height: 100vh;
    padding: 32px 24px;
    background: var(--mst-background);
    color: var(--mst-text);
    font-family: Arial, sans-serif;
    font-size: 15px;
    line-height: 1.5;
  }

  .master-shell,
  .master-shell * {
    box-sizing: border-box;
  }

  .master-shell .mst-container {
    max-width: 1200px;
    margin: 0 auto;
  }

  .master-shell .mst-breadcrumb {
    margin: 0 0 12px;
    color: var(--mst-muted);
    font-size: 13px;
  }

  .master-shell .mst-page-heading {
    margin: 0;
    color: var(--mst-navy);
    font-size: 30px;
    line-height: 1.25;
  }

  .master-shell .mst-description {
    margin: 10px 0 26px;
    color: var(--mst-muted);
  }

  .master-shell .mst-layout {
    display: grid;
    grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
    gap: 24px;
    align-items: start;
  }

  .master-shell .mst-panel {
    min-width: 0;
    overflow: hidden;
    background: var(--mst-surface);
    border: 1px solid var(--mst-border);
    border-radius: 10px;
    box-shadow: 0 3px 14px rgba(20, 45, 78, 0.04);
  }

  .master-shell .mst-panel-header {
    padding: 18px 22px;
    background: var(--mst-navy);
    color: #FFFFFF;
  }

  .master-shell .mst-panel-title {
    margin: 0;
    font-size: 18px;
    line-height: 1.4;
  }

  .master-shell .mst-panel-description {
    margin: 5px 0 0;
    color: #D5E2F1;
    font-size: 13px;
  }

  .master-shell .mst-form-body {
    padding: 24px 22px;
  }

  .master-shell fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .master-shell .mst-field {
    margin-bottom: 20px;
  }

  .master-shell label {
    display: block;
    margin-bottom: 7px;
    color: var(--mst-text);
    font-size: 14px;
    font-weight: bold;
  }

  .master-shell .mst-required {
    color: var(--mst-error);
  }

  .master-shell input,
  .master-shell select,
  .master-shell textarea {
    display: block;
    width: 100%;
    min-height: 44px;
    padding: 11px 12px;
    border: 1px solid var(--mst-border);
    border-radius: 7px;
    background: var(--mst-surface);
    color: var(--mst-text);
    font: inherit;
  }

  .master-shell textarea {
    resize: vertical;
  }

  .master-shell input::placeholder,
  .master-shell textarea::placeholder {
    color: var(--mst-muted);
    opacity: 1;
  }

  .master-shell input[readonly] {
    background: #F0F4F9;
    color: #52657D;
  }

  .master-shell .mst-field-note {
    margin: 6px 0 0;
    color: var(--mst-muted);
    font-size: 12px;
  }

  .master-shell.mst-green {
    --mst-navy: #173A32;
    --mst-teal: #226C50;
    --mst-background: #F5F7F4;
    --mst-pale-blue: #E8F2EB;
    --mst-border: #CFE0D5;
  }

  .master-shell.mst-green .mst-panel-description {
    color: #CFE0D5;
  }

  .master-shell.mst-green .mst-button:hover:not(:disabled) {
    background: #1B5640;
    border-color: #1B5640;
  }

  .master-shell.mst-green .mst-secondary,
  .master-shell.mst-green .mst-secondary:hover:not(:disabled) {
    border-color: #B8D3C2;
  }

  .master-shell .mst-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 0 0 18px;
  }

  .master-shell .mst-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding-top: 4px;
  }

  .master-shell .mst-button {
    min-height: 44px;
    padding: 10px 18px;
    border: 1px solid var(--mst-teal);
    border-radius: 7px;
    background: var(--mst-teal);
    color: #FFFFFF;
    font: inherit;
    font-weight: bold;
    cursor: pointer;
  }

  .master-shell .mst-button:hover:not(:disabled) {
    background: #066B76;
    border-color: #066B76;
  }

  .master-shell .mst-secondary {
    background: #FFFFFF;
    border-color: #B9C8DA;
    color: var(--mst-navy);
  }

  .master-shell .mst-secondary:hover:not(:disabled) {
    background: var(--mst-pale-blue);
    border-color: #B9C8DA;
  }

  .master-shell .mst-danger {
    background: #FFFFFF;
    border-color: #F0B8B2;
    color: var(--mst-error);
  }

  .master-shell .mst-danger:hover:not(:disabled) {
    background: #FEF3F2;
    border-color: #F0B8B2;
  }

  .master-shell button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .master-shell .mst-required-note {
    margin: 16px 0 0;
    color: var(--mst-muted);
    font-size: 12px;
  }

  .master-shell .mst-feedback {
    margin: 16px 0 0;
    padding: 12px;
    border-radius: 7px;
    font-size: 14px;
  }

  .master-shell .mst-error {
    background: #FEF3F2;
    color: var(--mst-error);
    border: 1px solid #FECDCA;
  }

  .master-shell .mst-success {
    background: #EAF7F8;
    color: #08636C;
    border: 1px solid #B8E0E4;
  }

  .master-shell .mst-record-window {
    height: 420px;
    overflow: auto;
  }

  .master-shell table {
    width: 100%;
    border-spacing: 0;
    border-collapse: separate;
    text-align: left;
  }

  .master-shell th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--mst-pale-blue);
    color: var(--mst-navy);
    font-size: 13px;
  }

  .master-shell th,
  .master-shell td {
    padding: 13px 18px;
    border-bottom: 1px solid var(--mst-border);
    vertical-align: top;
    overflow-wrap: anywhere;
  }

  .master-shell td {
    font-size: 14px;
  }

  .master-shell tbody tr:hover td {
    background: #F4F8FC;
  }

  .master-shell .mst-selected td,
  .master-shell .mst-selected:hover td {
    background: var(--mst-pale-blue);
  }

  .master-shell .mst-selected td:first-child {
    box-shadow: inset 3px 0 0 var(--mst-teal);
  }

  .master-shell .mst-record-button {
    display: block;
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--mst-navy);
    text-align: left;
    font: inherit;
    font-weight: bold;
    cursor: pointer;
  }

  .master-shell .mst-record-button:hover:not(:disabled) {
    color: var(--mst-teal);
    text-decoration: underline;
  }

  .master-shell .mst-empty {
    padding: 22px;
    color: var(--mst-muted);
  }

  .master-shell .mst-search {
    padding: 18px 22px;
    border-top: 1px solid var(--mst-border);
    background: #F8FAFD;
  }

  .master-shell .mst-search-input {
    position: relative;
  }

  .master-shell .mst-search-icon {
    position: absolute;
    top: 50%;
    left: 13px;
    width: 18px;
    height: 18px;
    color: var(--mst-muted);
    transform: translateY(-50%);
    pointer-events: none;
  }

  .master-shell .mst-search-input input {
    padding-left: 40px;
  }

  .master-shell .mst-note {
    margin: 9px 0 0;
    color: var(--mst-muted);
    font-size: 12px;
  }

  .master-shell :is(button, input, select, textarea, .mst-record-window):focus-visible {
    outline: 3px solid #8FCBD2;
    outline-offset: 3px;
  }

  @media (max-width: 850px) {
    .master-shell {
      padding: 24px 16px;
    }

    .master-shell .mst-layout {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`

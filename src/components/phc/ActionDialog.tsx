import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { composePhone, isUsablePhone, localPart, SAUDI_PREFIX } from "@/lib/phone-entry";
import { exactMatch, suggest } from "@/lib/name-suggest";
import { applySuggestions, pendingSuggestions } from "@/lib/suggested-fields";
import {
  autoDraftId,
  draftKey as makeDraftKey,
  draftPayload,
  hasContent,
  readDraft,
} from "@/lib/form-draft";
import {
  validateDateBounds,
  dateBoundsErrorKey,
  maxAllowedDate,
  MIN_DATE,
} from "@/lib/date-bounds";
import { Button, Checkbox, Input, Modal, Select } from "antd";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import { uploadAttachment } from "@/lib/storage-actions";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { DraftRestoredNote } from "@/components/phc/DraftRestoredNote";

/**
 * A field that only appears once another answer calls for it.
 *
 * "Other" lists need somewhere to write what "other" was, and a free-text box
 * sitting there permanently under a closed list is one more thing to read past
 * on a twenty-field form.
 */
export type DialogFieldCondition = { field: string; equals: string };

export type DialogField =
  | {
      key: string;
      // "phone" is a text box with a +966 chip in front of it. See
      // phone-entry.ts -- the prefix is a default, not a cage.
      type: "text" | "textarea" | "date" | "checkbox" | "phone";
      showWhen?: DialogFieldCondition;
      label: string;
      placeholder?: string;
      required?: boolean;
      defaultValue?: string;
    }
  | {
      key: string;
      /**
       * A text box that shows what is already on file as you type.
       *
       * Free text is still accepted -- a genuinely new company has to be
       * enterable -- but the matching row is offered first, which is the only
       * place a duplicate can be prevented rather than cleaned up later.
       */
      type: "autocomplete";
      label: string;
      placeholder?: string;
      required?: boolean;
      defaultValue?: string;
      showWhen?: DialogFieldCondition;
      /** Names already in the system. Fetched once by the caller, not per key. */
      suggestions: string[];
      /** Shown under the box when what was typed is already on file. */
      knownHint?: string;
      /**
       * A second line, computed from the value.
       *
       * The caller knows what is worth saying about a particular name -- past
       * work with this client, for instance -- and the field does not. Return
       * null to say nothing.
       */
      hintFor?: (value: string) => string | null;
    }
  | {
      key: string;
      type: "select";
      showWhen?: DialogFieldCondition;
      label: string;
      required?: boolean;
      defaultValue?: string;
      options: { value: string; label: string }[];
      onCreateNew?: () => Promise<{ value: string; label: string } | null>;
      createLabel?: string;
    }
  | {
      key: string;
      type: "file";
      showWhen?: DialogFieldCondition;
      label: string;
      required?: boolean;
      // Folder within the attachments bucket, e.g. "boq" or "quotations".
      folder: string;
    }
  | {
      showWhen?: DialogFieldCondition;
      // Accepts either a pasted link or an uploaded file, into the same value.
      //
      // Spec §24 lists "Email reference" among the attachments an RFQ carries,
      // and the Source dropdown leads with "Email" — so the common case is a
      // link to a message, not a file on disk. The intake form's evidence field
      // was declared `type: "file"` while being labelled "evidence URL", so a
      // salesperson whose RFQ arrives by email had nothing to paste it into
      // (field report 2026-08-05).
      key: string;
      type: "file_or_url";
      label: string;
      required?: boolean;
      folder: string;
      placeholder?: string;
      defaultValue?: string;
    };

/**
 * A text box that offers what is already on file.
 *
 * Its own component because the open/closed state belongs to the field, not to
 * the dialog: keeping it in the dialog would mean one flag shared by every
 * autocomplete on the form, and opening one would open them all.
 *
 * The matched characters are marked in the ORIGINAL name -- see
 * name-suggest.ts for why that needs a fold that changes no lengths.
 */
function AutocompleteField({
  id, value, placeholder, suggestions, knownHint, hintFor, invalid, describedBy, onChange,
}: {
  id: string;
  value: string;
  placeholder?: string;
  suggestions: string[];
  knownHint?: string;
  hintFor?: (value: string) => string | null;
  invalid?: boolean;
  describedBy?: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const matches = open ? suggest(suggestions, (x) => x, value) : [];
  const known = exactMatch(suggestions, (x) => x, value);

  return (
    <div className="relative">
      <Input
        id={id}
        type="text"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        status={invalid ? "error" : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-expanded={matches.length > 0}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        // A click on a suggestion blurs the input first, so closing has to wait
        // for the click to land.
        onBlur={() => setTimeout(() => setOpen(false), 120)}
      />

      {matches.length > 0 ? (
        <ul className="absolute z-50 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover py-1 shadow-md">
          {matches.map((m) => (
            <li key={m.label}>
              <button
                type="button"
                className="w-full px-3 py-1.5 text-start text-sm hover:bg-surface-2"
                onMouseDown={(e) => { e.preventDefault(); onChange(m.label); setOpen(false); }}
              >
                {m.ranges.length === 0 ? m.label : (
                  <>
                    {m.label.slice(0, m.ranges[0][0])}
                    <mark className="bg-amber/30 text-foreground">
                      {m.label.slice(m.ranges[0][0], m.ranges[0][1])}
                    </mark>
                    {m.label.slice(m.ranges[0][1])}
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Said after the fact as well as during: someone who typed the name in
          full, without using the list, still needs to know it is not new. */}
      {known && knownHint ? (
        <p className="mt-1 text-xs text-won-on-tint">{knownHint}</p>
      ) : null}

      {/* Independent of `known`: PHC may have worked for a company that has no
          account row yet, and that is exactly when saying so is worth most. */}
      {hintFor?.(value) ? (
        <p className="mt-1 text-xs text-info">{hintFor(value)}</p>
      ) : null}
    </div>
  );
}

export function ActionDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  submitLabel,
  destructive,
  onSubmit,
  draftId,
  recordId,
  sections,
  progressive = false,
  suggest: suggestFrom,
  headerSlot,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: ReactNode;
  fields: DialogField[];
  /** Wide grouped presentation; omitted by other dialogs. */
  sections?: { title: string; keys: string[] }[];
  progressive?: boolean;
  submitLabel: string;
  destructive?: boolean;
  onSubmit: (values: Record<string, string>) => Promise<void> | void;
  /**
   * Give a form an id and it keeps what was typed into it.
   *
   * Reported 2026-09-02: leaving a half-filled entry form loses everything. The
   * draft is per person (the key carries the user id), announced rather than
   * restored silently, and discardable in one click. See form-draft.ts.
   *
   * Since 2026-10-22 every dialog keeps a draft unless told not to: without an
   * id, one is derived from the page, the title, the fields and `recordId`
   * (autoDraftId). `false` turns it off -- for a form holding a secret, which
   * must never be written to the browser's storage.
   */
  draftId?: string | false;
  /**
   * The record this dialog acts on, when the page URL does not already say
   * (a per-row dialog on a list). Keeps one row's draft off another row.
   */
  recordId?: string | null;
  /**
   * Values already on file for this entry, offered rather than assumed
   * (manager feedback 2026-10-19: "autofill from previous data, shown in blue
   * with a confirm tick"). Called as the form changes; whatever it returns
   * fills only fields that are empty and untouched. Those fields show blue
   * with a ✓ until confirmed or edited, and the form will not submit while
   * one is still only a suggestion. See suggested-fields.ts.
   */
  suggest?: (values: Record<string, string>) => Record<string, string> | null;
  /** Rendered under the title, above the fields (New Intake's "read email" box). */
  headerSlot?: ReactNode;
}) {
  const { t } = useI18n();
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [extraOptions, setExtraOptions] = useState<Record<string, { value: string; label: string }[]>>({});
  const [creating, setCreating] = useState<string | null>(null);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const formId =
    draftId === false
      ? null
      : draftId ?? autoDraftId({ path: pathname, title, fieldKeys: fields.map((f) => f.key), recordId });
  const liveKey = formId ? makeDraftKey(user?.id, formId) : null;
  // The key is fixed when the dialog opens. While it is open the path can
  // change under it (a submit that navigates), fields can arrive late (a
  // duplicate check), and the title follows the language -- none of which
  // should move the draft somewhere it will not be found again.
  const [storageKey, setStorageKey] = useState<string | null>(null);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [suggested, setSuggested] = useState<Set<string>>(() => new Set());
  // Fields the person has changed by hand. A suggestion never overwrites one,
  // including one they deliberately cleared.
  const touchedRef = useRef<Set<string>>(new Set());
  const suggestRef = useRef(suggestFrom);
  suggestRef.current = suggestFrom;

  // `fields` is rebuilt inline by every caller (e.g. `fields={newIntakeFields(...)}`),
  // so its identity changes on every parent render. Keeping it in a ref lets the
  // seeding effect read the current fields without depending on that identity.
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;

  // Seed ONLY on the false -> true edge of `open`.
  //
  // This used to be `useEffect(..., [open, fields])`, which reset every input to
  // its default on any parent re-render while the dialog was open. React Query
  // refetches on window focus by default, so the sequence a real user performs —
  // open the form, switch to email to copy a link, come back — refetched, re-rendered,
  // handed the dialog a new `fields` array, and wiped everything they had typed.
  // Reported from the field 2026-08-05; it affected every dialog in the app, and
  // made spec §45-1 ("create a new RFQ in under two minutes") unachievable.
  const wasOpen = useRef(false);
  const defaultsRef = useRef<Record<string, string>>({});
  useEffect(() => {
    if (open && !wasOpen.current) {
      const seed: Record<string, string> = {};
      for (const f of fieldsRef.current) seed[f.key] = "defaultValue" in f ? (f.defaultValue ?? "") : "";
      defaultsRef.current = { ...seed };

      // A draft is layered ON TOP of the defaults, never instead of them: a
      // field the user never reached still gets its seeded value.
      let restored: number | null = null;
      setStorageKey(liveKey);
      if (liveKey) {
        try {
          const d = readDraft(localStorage.getItem(liveKey), Date.now());
          if (d) {
            Object.assign(seed, d.values);
            restored = d.savedAt;
          }
        } catch {
          // Private windows and blocked site data throw on access. A form that
          // cannot open because of a draft is worse than one that lost it.
        }
      }
      setExpandedSections([]);
      setSubmitError(null);
      setValues(seed);
      setRestoredAt(restored);
      setErrors({});
      setSuggested(new Set());
      touchedRef.current = new Set();
    }
    // Closed: no key, so the first render of the next opening -- still holding
    // the last session's values -- cannot write them anywhere.
    if (!open) setStorageKey(null);
    wasOpen.current = open;
  }, [open, liveKey]);

  useEffect(() => {
    if (!open || !suggestRef.current) return;
    const proposal = suggestRef.current(values);
    if (!proposal) return;
    const r = applySuggestions(values, suggested, touchedRef.current, proposal);
    if (r.values !== values) setValues(r.values);
    if (r.suggested !== suggested) setSuggested(r.suggested);
  }, [values, open, suggested, suggestFrom]);

  const confirmSuggestion = (key: string) => {
    touchedRef.current.add(key);
    setSuggested((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    clearFieldError(key);
  };

  const confirmAllSuggestions = () => {
    for (const key of suggested) { touchedRef.current.add(key); clearFieldError(key); }
    setSuggested(new Set());
  };

  // Written on every change while the dialog is open. Only what the user
  // actually typed -- see draftPayload for why defaults are excluded.
  useEffect(() => {
    if (!open || !storageKey) return;
    const payload = draftPayload(values, defaultsRef.current);
    try {
      if (hasContent(payload)) {
        localStorage.setItem(storageKey, JSON.stringify({ values: payload, savedAt: Date.now() }));
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Storage full, or disabled. Losing the draft is the old behaviour, not
      // a new failure, and it must not take the form down with it.
    }
  }, [values, open, storageKey]);

  const clearDraft = () => {
    if (!storageKey) return;
    try { localStorage.removeItem(storageKey); } catch { /* see above */ }
  };

  const discardDraft = () => {
    clearDraft();
    setValues({ ...defaultsRef.current });
    setRestoredAt(null);
  };

  /**
   * Whether a field is on screen right now.
   *
   * Used by BOTH the renderer and the validator, deliberately: a hidden
   * required field that blocks submit is a form refusing to save for a reason
   * nobody can see.
   */
  const isVisible = (f: DialogField) =>
    !f.showWhen || values[f.showWhen.field] === f.showWhen.equals;

  function clearFieldError(key: string) {
    // Every hand edit comes through here, so it is also where an edit counts
    // as confirming a suggested value.
    touchedRef.current.add(key);
    setSuggested((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit() {
    // Collect all validation errors before bailing so every required field is marked at once.
    const newErrors: Record<string, string> = {};
    for (const key of pendingSuggestions(suggested, fields.filter(isVisible).map((f) => f.key))) {
      newErrors[key] = t("dialog_confirm_suggestion");
    }
    for (const f of fields) {
      if (!isVisible(f)) continue;
      if (newErrors[f.key]) continue;
      if (f.required && !values[f.key]) {
        newErrors[f.key] = t("dialog_field_required");
        continue;
      }
      // Date bounds: the browser's own date picker happily emits six-digit
      // years, which then sit in the DB excluded from every deadline query.
      // See src/lib/date-bounds.ts for the live case this guards against.
      if (f.type === "date") {
        const res = validateDateBounds(values[f.key]);
        if (!res.ok) newErrors[f.key] = t(dateBoundsErrorKey(res.reason));
      }
      // A phone that was typed must be dialable. An empty one is the required
      // check's business, not this one's -- two errors on one field would be
      // the form arguing with itself.
      if (f.type === "phone" && values[f.key] && !isUsablePhone(values[f.key])) {
        newErrors[f.key] = t("dialog_phone_invalid");
      }
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      if (progressive && sections) {
        setExpandedSections(sections.filter(s => s.keys.some(k => newErrors[k])).map(s => s.title));
      }
      requestAnimationFrame(() => document.getElementById(Object.keys(newErrors)[0])?.focus());
      return;
    }
    setErrors({});
    setSubmitError(null);
    setBusy(true);
    try {
      await onSubmit(values);
      // Only here. A failed submit keeps the draft, which is the moment it is
      // most needed.
      clearDraft();
      setRestoredAt(null);
      onOpenChange(false);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t("error_generic"));
      // Focus the message: it is read out, and focus stays inside the Modal so Escape still closes it.
      requestAnimationFrame(() => document.getElementById("action-dialog-submit-error")?.focus());
    } finally {
      setBusy(false);
    }
  }

  // Long forms (e.g. the intake form's ~19 fields) get a wider dialog and a
  // 2-column grid so the dialog scrolls a handful of rows deep instead of a
  // single towering column; short forms (most callers — a single "reason"
  // textarea, 2-3 fields) are untouched.
  const isWide = fields.length > 6;

  const renderField = (f: DialogField) => (
            <div key={f.key} className={cn("grid min-w-0 content-start gap-1.5", isWide && (f.type === "textarea" || f.type === "file" || f.type === "file_or_url") && "sm:col-span-2", suggested.has(f.key) && "[&_input]:text-info [&_textarea]:text-info [&_.ant-select-content]:text-info [&_.ant-select-selection-item]:text-info")}>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={f.key} className={cn("text-xs font-medium tracking-[0.02em] text-muted-foreground", sections && f.type === "checkbox" && "sr-only")}>
                  {f.label}
                  {f.required ? <span aria-hidden="true" className="text-destructive"> *</span> : ""}
                </label>
                {suggested.has(f.key) ? (
                  <Button
                    size="small"
                    color="primary"
                    variant="outlined"
                    icon={<Check className="h-3 w-3" aria-hidden="true" />}
                    onClick={() => confirmSuggestion(f.key)}
                    aria-label={`${t("dialog_confirm_suggestion_aria")}: ${f.label}`}
                    title={t("dialog_confirm_suggestion_aria")}
                  >
                    {t("dialog_confirm")}
                  </Button>
                ) : null}
              </div>
              {f.type === "textarea" ? (
                <Input.TextArea
                  id={f.key}
                  status={errors[f.key] ? "error" : undefined}
                  value={values[f.key] ?? ""}
                  placeholder={"placeholder" in f ? f.placeholder : undefined}
                  aria-required={f.required ?? undefined}
                  aria-invalid={errors[f.key] ? true : undefined}
                  aria-describedby={errors[f.key] ? `${f.key}-err` : undefined}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, [f.key]: e.target.value }));
                    clearFieldError(f.key);
                  }}
                  rows={sections ? 2 : 4}
                />
              ) : f.type === "file" ? (
                <div className="flex items-center gap-2">
                  <Input
                    id={f.key}
                    type="file"
                    status={errors[f.key] ? "error" : undefined}
                    disabled={uploading}
                    aria-required={f.required ?? undefined}
                    aria-invalid={errors[f.key] ? true : undefined}
                    aria-describedby={errors[f.key] ? `${f.key}-err` : undefined}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      clearFieldError(f.key);
                      try {
                        // Persist the PATH, not a signed URL. A signed URL is a temporary
                        // key that expires and leaves the row pointing at nothing.
                        const { path } = await uploadAttachment(f.folder, file);
                        setValues((v) => ({ ...v, [f.key]: path }));
                      } catch (err) {
                        toast.error(t("toast_error") + (err instanceof Error ? `: ${err.message}` : ""));
                      } finally {
                        setUploading(false);
                      }
                    }}
                  />
                  {values[f.key] ? <span className="text-xs text-won" aria-hidden="true">✓</span> : null}
                </div>
              ) : f.type === "file_or_url" ? (
                <div className="grid gap-1.5">
                  <Input
                    id={f.key}
                    type="text"
                    inputMode="url"
                    status={errors[f.key] ? "error" : undefined}
                    value={values[f.key] ?? ""}
                    placeholder={f.placeholder ?? t("dialog_paste_link")}
                    aria-required={f.required ?? undefined}
                    aria-invalid={errors[f.key] ? true : undefined}
                    aria-describedby={errors[f.key] ? `${f.key}-err` : undefined}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, [f.key]: e.target.value }));
                      clearFieldError(f.key);
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <span className="text-2xs tracking-[0.02em] text-muted-foreground">
                      {t("dialog_or_upload")}
                    </span>
                    <Input
                      type="file"
                      size="small"
                      className="flex-1 text-xs"
                      disabled={uploading}
                      aria-label={`${f.label} — ${t("dialog_or_upload")}`}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploading(true);
                        clearFieldError(f.key);
                        try {
                          // Persist the PATH, not a signed URL. A signed URL
                          // is a temporary key that expires and leaves the row
                          // pointing at nothing; the path is the address.
                          const { path } = await uploadAttachment(f.folder, file);
                          setValues((v) => ({ ...v, [f.key]: path }));
                        } catch (err) {
                          toast.error(t("toast_error") + (err instanceof Error ? `: ${err.message}` : ""));
                        } finally {
                          setUploading(false);
                        }
                      }}
                    />
                  </div>
                </div>
              ) : f.type === "checkbox" ? (
                // Phase 2 intake needs a few plain yes/no facts ("did a BOQ
                // arrive?"). Modelled as a real checkbox rather than a
                // two-option select so it reads as the boolean it is.
                <Checkbox
                  id={f.key}
                  // Stored as "true"/"" so the shared values map stays
                  // Record<string,string> — widening it would touch every
                  // dialog in the app for one field type.
                  checked={values[f.key] === "true"}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.checked ? "true" : "" }))}
                >
                  <span className="text-muted-foreground">{f.label}</span>
                </Checkbox>
              ) : f.type === "select" ? (
                <Select
                  id={f.key}
                  className="w-full"
                  // Not virtual: every option is a real role="option" in the DOM (screen readers and e2e pick by role).
                  virtual={false}
                  // No close animation: a fading popup stays on top of antd's Escape stack and swallows the Escape meant for the dialog.
                  transitionName=""
                  placeholder="—"
                  status={errors[f.key] ? "error" : undefined}
                  aria-required={f.required ?? undefined}
                  aria-invalid={errors[f.key] ? true : undefined}
                  aria-describedby={errors[f.key] ? `${f.key}-err` : undefined}
                  disabled={creating === f.key}
                  loading={creating === f.key}
                  value={values[f.key] ? values[f.key] : undefined}
                  onChange={async (v: string) => {
                    if (v === "__create__") {
                      if (!f.onCreateNew) return;
                      setCreating(f.key);
                      try {
                        const created = await f.onCreateNew();
                        if (created) {
                          setExtraOptions((prev) => ({ ...prev, [f.key]: [...(prev[f.key] ?? []), created] }));
                          setValues((prev) => ({ ...prev, [f.key]: created.value }));
                          clearFieldError(f.key);
                        }
                      } finally {
                        setCreating(null);
                      }
                      return;
                    }
                    setValues((prev) => ({ ...prev, [f.key]: v === "__none__" ? "" : v }));
                    clearFieldError(f.key);
                  }}
                  options={[
                    ...(f.onCreateNew ? [{ value: "__create__", label: f.createLabel ?? t("dialog_create_new") }] : []),
                    ...[...f.options, ...(extraOptions[f.key] ?? [])].map((o) => ({ value: o.value === "" ? "__none__" : o.value, label: o.label })),
                  ]}
                />
              ) : f.type === "autocomplete" ? (
                <AutocompleteField
                  id={f.key}
                  value={values[f.key] ?? ""}
                  placeholder={f.placeholder}
                  suggestions={f.suggestions}
                  knownHint={f.knownHint}
                  hintFor={f.hintFor}
                  invalid={errors[f.key] ? true : undefined}
                  describedBy={errors[f.key] ? `${f.key}-err` : undefined}
                  onChange={(v) => {
                    setValues((prev) => ({ ...prev, [f.key]: v }));
                    clearFieldError(f.key);
                  }}
                />
              ) : f.type === "phone" ? (
                // The chip is a label, not a value: what gets stored always
                // carries its own country code, so a number is never ambiguous
                // once it leaves this box.
                <div dir={sections ? "ltr" : undefined}>
                  <Input
                    id={f.key}
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    className="num"
                    data-tabular="true"
                    status={errors[f.key] ? "error" : undefined}
                    // Always a node, even when empty: toggling an antd prefix remounts the input and drops focus mid-typing.
                    prefix={
                      <span className="num select-none text-sm text-muted-foreground" data-tabular="true">
                        {localPart(values[f.key] ?? "").showsPrefix ? SAUDI_PREFIX : null}
                      </span>
                    }
                    value={localPart(values[f.key] ?? "").text}
                    placeholder={"placeholder" in f ? f.placeholder : "5X XXX XXXX"}
                    aria-required={f.required ?? undefined}
                    aria-invalid={errors[f.key] ? true : undefined}
                    aria-describedby={errors[f.key] ? `${f.key}-err` : undefined}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, [f.key]: composePhone(e.target.value) }));
                      clearFieldError(f.key);
                    }}
                  />
                </div>
              ) : (
                <Input
                  id={f.key}
                  type={f.type === "date" ? "date" : "text"}
                  // Native bounds stop the spinner/keyboard from reaching an
                  // absurd year at all; handleSubmit still re-checks, since a
                  // pasted value can bypass these.
                  min={f.type === "date" ? MIN_DATE : undefined}
                  max={f.type === "date" ? maxAllowedDate() : undefined}
                  status={errors[f.key] ? "error" : undefined}
                  value={values[f.key] ?? ""}
                  placeholder={"placeholder" in f ? f.placeholder : undefined}
                  aria-required={f.required ?? undefined}
                  aria-invalid={errors[f.key] ? true : undefined}
                  aria-describedby={errors[f.key] ? `${f.key}-err` : undefined}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, [f.key]: e.target.value }));
                    clearFieldError(f.key);
                  }}
                />
              )}
              {errors[f.key] ? (
                <p id={`${f.key}-err`} role="alert" className="text-xs text-destructive">
                  {errors[f.key]}
                </p>
              ) : null}
            </div>
  );

  return (
    <Modal
      open={open}
      onCancel={() => { if (!busy && !uploading) onOpenChange(false); }}
      centered
      destroyOnHidden
      width={sections ? 768 : isWide ? 672 : 448}
      // The title is a heading, as the Radix one was (screen readers and e2e find dialogs by it).
      title={<h2 className="text-base font-semibold">{title}</h2>}
      styles={{ body: sections ? { display: "flex", flexDirection: "column", gap: 12, maxHeight: "calc(100dvh - 220px)", overflow: "hidden" } : { display: "flex", flexDirection: "column", gap: 12 } }}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="text" onClick={() => onOpenChange(false)} disabled={busy || uploading}>
            {t("cancel")}
          </Button>
          <Button type="primary" danger={destructive} onClick={handleSubmit} loading={busy || uploading}>
            {busy || uploading ? t("loading") : submitLabel}
          </Button>
        </div>
      }
    >
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}

        {headerSlot}

        {suggested.size > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-info/30 bg-info/5 px-3 py-2 text-xs text-info">
            <span>{t("dialog_suggested_hint")}</span>
            <Button size="small" onClick={confirmAllSuggestions}>
              {t("dialog_confirm_all")} ({suggested.size})
            </Button>
          </div>
        ) : null}

        {restoredAt !== null ? <DraftRestoredNote savedAt={restoredAt} onDiscard={discardDraft} /> : null}

        <div className={cn("grid gap-4 overflow-y-auto py-2", sections ? "min-h-0 grid-cols-1 items-start gap-3 pe-1" : isWide && "sm:grid-cols-2 max-h-[55vh] pe-1")}>
          {sections ? sections.map((section, index) => {
            const expanded = !progressive || index === 0 || expandedSections.includes(section.title);
            const panelId = `dialog-section-${index}`;
            return <section key={section.title} className="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
              {progressive && index > 0 ? <button type="button" className="flex min-h-11 w-full items-center justify-between text-start text-sm font-semibold" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpandedSections(prev => expanded ? prev.filter(s => s !== section.title) : [...prev, section.title])}>
                {section.title}<span aria-hidden="true">{expanded ? "−" : "+"}</span>
              </button> : <h2 className="mb-3 text-sm font-semibold">{section.title}</h2>}
              <div id={panelId} hidden={!expanded}>
                <div className="grid grid-cols-1 content-start gap-x-3 gap-y-3 sm:grid-cols-2">
                  {section.keys.flatMap(key => {
                    const field = fields.find(candidate => candidate.key === key);
                    return field && isVisible(field) ? [renderField(field)] : [];
                  })}
                </div>
              </div>
            </section>;
          }) : fields.filter(isVisible).map(renderField)}
        </div>
        {submitError ? <p id="action-dialog-submit-error" tabIndex={-1} role="alert" className="rounded-md border border-destructive/30 p-3 text-sm text-destructive">{submitError}</p> : null}
    </Modal>
  );
}

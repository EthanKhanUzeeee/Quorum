import { X } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { FileDrop } from '../../components/file-drop';
import { IconButton } from '../../components/icon-button';
import { InlineError } from '../../components/inline-error';
import { Label } from '../../components/label';
import { PillTabs } from '../../components/pill-tabs';
import { Select } from '../../components/select';
import { TextField } from '../../components/text-field';
import { ApiError } from '../../lib/api';
import { useSectionSearch } from '../../lib/section';
import { useAddEntry, useLedgerSummary, useUploadFile } from './api';
import { categoryChoices, validateEntry, type EntryDraft, type FieldErrors } from './entry-form';
import { emptyLine, LinesEditor } from './lines-editor';
import { ProjectPicker, type PickedProject } from './project-picker';

const SHOWN_FIELDS =
  /^(entryType|category|description|occurredOn|projectId|receiptFileId|amountCentavos|lines(\.\d+\.(particular|quantity|unitPriceCentavos))?)$/;

function today(): string {
  // en-CA writes the local date as YYYY-MM-DD.
  return new Date().toLocaleDateString('en-CA');
}

/** Mounted only while open, so every opening starts with a blank form. */
export function AddEntryDialog({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const navigate = useNavigate();
  const search = useSectionSearch();
  const summary = useLedgerSummary();
  const add = useAddEntry();
  const upload = useUploadFile();
  const [draft, setDraft] = useState<EntryDraft>(() => ({
    entryType: 'addition',
    category: '',
    description: '',
    occurredOn: today(),
    projectId: '',
    mode: 'single',
    amount: '',
    lines: [emptyLine(1)],
  }));
  const [project, setProject] = useState<PickedProject | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const set = (change: Partial<EntryDraft>) => setDraft((current) => ({ ...current, ...change }));
  // Line errors are numbered by position, so they are dropped when the rows change.
  const clearAmountErrors = () =>
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !/^(lines|amountCentavos)/.test(key)),
      ),
    );
  const close = () => {
    if (!add.isPending) onClose();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (add.isPending || upload.isPending) return;
    add.reset();
    const result = validateEntry({ ...draft, projectId: project?.id ?? '' });
    // Saving now would silently post the entry without the receipt that was chosen.
    const unsent = upload.isError ? { receiptFileId: 'Retry or remove the receipt first' } : null;
    if (result.errors || unsent) {
      setErrors({ ...result.errors, ...unsent });
      return;
    }
    setErrors({});
    add.mutate(
      { ...result.entry, ...(upload.data && { receiptFileId: upload.data.id }) },
      {
        onSuccess: (entry) => {
          onClose();
          void navigate({ pathname: `/ledger/${entry.id}`, search }, { state: { fromList: true } });
        },
        onError: (error) => {
          if (error instanceof ApiError && error.fields) setErrors(error.fields);
        },
      },
    );
  }

  const otherErrors = Object.entries(errors).filter(([key]) => !SHOWN_FIELDS.test(key));
  const failed = add.error && !(add.error instanceof ApiError && add.error.fields);

  return (
    <Dialog
      open
      onClose={close}
      title="Add entry"
      actions={
        <>
          <Button variant="secondary" disabled={add.isPending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form={formId} busy={add.isPending} disabled={upload.isPending}>
            Save entry
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <PillTabs
            label="Entry type"
            tabs={[
              { id: 'addition', label: 'Addition' },
              { id: 'deduction', label: 'Deduction' },
            ]}
            value={draft.entryType}
            onChange={(entryType) => set({ entryType })}
          />
          {errors.entryType && <p className="text-sm text-wait">{errors.entryType}</p>}
        </div>
        <Select
          label="Category"
          options={categoryChoices(summary.data?.entryCount === 0)}
          value={draft.category}
          error={errors.category}
          onChange={(event) => set({ category: event.target.value as EntryDraft['category'] })}
        />
        <TextField
          label="Description"
          value={draft.description}
          error={errors.description}
          onChange={(event) => set({ description: event.target.value })}
        />
        <TextField
          label="Date"
          type="date"
          className="font-mono tabular-nums"
          value={draft.occurredOn}
          error={errors.occurredOn}
          onChange={(event) => set({ occurredOn: event.target.value })}
        />
        <ProjectPicker value={project} onChange={setProject} error={errors.projectId} />

        <PillTabs
          label="Amount mode"
          tabs={[
            { id: 'single', label: 'Single amount' },
            { id: 'lines', label: 'Itemized lines' },
          ]}
          value={draft.mode}
          onChange={(mode) => {
            set({ mode });
            clearAmountErrors();
          }}
        />
        {draft.mode === 'single' ? (
          <TextField
            label="Amount (₱)"
            inputMode="decimal"
            className="font-mono tabular-nums"
            value={draft.amount}
            error={errors.amountCentavos}
            onChange={(event) => set({ amount: event.target.value })}
          />
        ) : (
          <LinesEditor
            lines={draft.lines}
            errors={errors}
            onChange={(lines) => {
              if (lines.length !== draft.lines.length) clearAmountErrors();
              set({ lines });
            }}
          />
        )}

        <div className="flex flex-col gap-2">
          <Label>Receipt (optional)</Label>
          {upload.data ? (
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-sm break-all">{upload.data.name}</span>
              <IconButton icon={X} label="Remove receipt" onClick={() => upload.reset()} />
            </div>
          ) : (
            <FileDrop
              label={upload.isPending ? 'Uploading receipt' : 'Upload receipt'}
              disabled={upload.isPending || add.isPending}
              onFile={(file) => upload.mutate(file)}
            />
          )}
          {upload.isError && (
            <div className="flex flex-wrap items-center gap-2">
              <InlineError what="Upload failed" onRetry={() => upload.mutate(upload.variables)} />
              <Button variant="ghost" onClick={() => upload.reset()}>
                Remove receipt
              </Button>
              <p className="w-full text-sm text-ink-2">{upload.error.message}</p>
            </div>
          )}
          {errors.receiptFileId && <p className="text-sm text-wait">{errors.receiptFileId}</p>}
        </div>

        {Object.keys(errors).length > 0 && <InlineError what="Check the marked fields" />}
        {otherErrors.map(([key, message]) => (
          <p key={key} className="text-sm text-wait">
            {key}: {message}
          </p>
        ))}
        {failed && (
          // No Retry button: the server may have posted it, and posting is not repeatable.
          <div className="flex flex-col gap-1">
            <InlineError what="Save failed" />
            <p className="text-sm text-ink-2">
              {add.error.message}. Check the ledger before saving again.
            </p>
          </div>
        )}
      </form>
    </Dialog>
  );
}

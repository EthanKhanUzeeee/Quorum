# audit

The Treasurer's audit of a budget proposal or liquidation report.

## See them

Run `pnpm dev` in `frontend/`, sign in as the Treasurer, open a project's Documents tab and press Audit on a pending document.

## Files

- Dialog: `audit-dialog.tsx` (`AuditDialog`, opened with a project id and document type)
- Data: `api.ts`
- Tests: `../project/documents/documents-tab.test.tsx`

## Rules

- Only show a way into the dialog when `canAudit` is true and the document is pending.
- Auditing a budget proposal needs a reserve amount, pre-filled from the confirmed budget expenses.
- The dialog audits the version it opened with.

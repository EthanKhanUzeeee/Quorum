import { Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Amount } from '../components/amount';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { Chip } from '../components/chip';
import { DateBlock } from '../components/date-block';
import { Dialog } from '../components/dialog';
import { Drawer } from '../components/drawer';
import { EmptyState } from '../components/empty-state';
import { FileDrop } from '../components/file-drop';
import { IconButton } from '../components/icon-button';
import { InlineError } from '../components/inline-error';
import { Label } from '../components/label';
import { MoneyHero } from '../components/money-hero';
import { PillTabs } from '../components/pill-tabs';
import { SearchInput } from '../components/search-input';
import { SegmentedBar } from '../components/segmented-bar';
import { Select } from '../components/select';
import { Skeleton } from '../components/skeleton';
import { StatTile } from '../components/stat-tile';
import { StatusDot } from '../components/status-dot';
import { TextArea } from '../components/text-area';
import { TextField } from '../components/text-field';

const variants = ['primary', 'secondary', 'ghost'] as const;
const statuses = [
  'draft',
  'pre_event',
  'approved',
  'post_event',
  'cleared',
  'cancelled',
  'not_required',
  'pending',
  'audited',
  'rejected',
] as const;
const terms = [
  { value: '1', label: '1st semester' },
  { value: '2', label: '2nd semester' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-4">{children}</div>;
}

export function UiGalleryPage() {
  const [tab, setTab] = useState<'updates' | 'ledger' | 'projects' | 'archive'>('updates');
  const [picked, setPicked] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [fileName, setFileName] = useState('');

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-12 p-4 md:p-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy">
          Component gallery
        </h1>
        <p className="text-sm text-ink-2">
          Development only. Hover, press and Tab through controls to see those states.
        </p>
      </header>

      <Section title="Buttons">
        {(['md', 'sm'] as const).map((size) => (
          <Row key={size}>
            {variants.map((variant) => (
              <Button key={variant} variant={variant} size={size}>
                Save {variant}
              </Button>
            ))}
            {variants.map((variant) => (
              <Button key={`off-${variant}`} variant={variant} size={size} disabled>
                Disabled {variant}
              </Button>
            ))}
            <Button size={size} busy>
              Saving entry
            </Button>
          </Row>
        ))}
        <Row>
          <IconButton icon={Plus} label="Add entry" />
          <IconButton icon={Plus} label="Add project" variant="secondary" />
          <IconButton icon={Trash2} label="Remove row" disabled />
        </Row>
      </Section>

      <Section title="Money">
        <Label>Balance</Label>
        <MoneyHero centavos={12345650} />
        <Card className="flex flex-col gap-2">
          <Amount entryType="addition" centavos={450000} />
          <Amount entryType="deduction" centavos={123450} />
        </Card>
        <div className="grid gap-4 md:grid-cols-3">
          <StatTile label="Reserved" value="₱4,500.00" sub="2 active reserves" />
          <StatTile label="To audit" value="3" />
        </div>
      </Section>

      <Section title="Status and tags">
        <Row>
          {statuses.map((status) => (
            <StatusDot key={status} status={status} />
          ))}
        </Row>
        <Row>
          <Chip>Plain tag</Chip>
          <Chip onClick={() => setPicked(!picked)} selected={picked}>
            Toggle chip
          </Chip>
          <Chip onClick={() => {}} selected>
            Selected chip
          </Chip>
          <Chip onClick={() => {}} disabled>
            Disabled chip
          </Chip>
        </Row>
        <PillTabs
          label="Sections"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'updates', label: 'Updates' },
            { id: 'ledger', label: 'Ledger' },
            { id: 'projects', label: 'Projects' },
            { id: 'archive', label: 'Archive', disabled: true },
          ]}
        />
      </Section>

      <Section title="Form controls">
        <div className="grid gap-4 md:grid-cols-2">
          <SearchInput label="Search ledger" />
          <SearchInput label="Search disabled" disabled />
          <TextField label="Title" placeholder="Intramurals" />
          <TextField label="Venue" error="Enter a venue" />
          <TextField label="Locked title" defaultValue="Opening day" disabled />
          <Select label="Term" options={terms} />
          <Select label="Term with error" options={terms} error="Pick a term" />
          <Select label="Term disabled" options={terms} disabled />
          <TextArea label="Notes" />
          <TextArea label="Audit note" error="Enter a note" />
          <TextArea label="Notes disabled" disabled />
        </div>
      </Section>

      <Section title="Files">
        <div className="grid gap-4 md:grid-cols-2">
          <FileDrop label="Upload proposal" onFile={(file) => setFileName(file.name)} />
          <FileDrop label="Upload disabled" onFile={() => {}} disabled />
        </div>
        {fileName && <p className="text-sm text-ink-2">Accepted: {fileName}</p>}
      </Section>

      <Section title="Overlays">
        <Row>
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
            Open drawer
          </Button>
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            Open dialog
          </Button>
        </Row>
        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Ledger entry">
          <div className="flex flex-col gap-4">
            <TextField label="Description" />
            <Button onClick={() => setDialogOpen(true)}>Review figures</Button>
          </div>
        </Drawer>
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="Confirm figures"
          actions={
            <>
              <Button variant="secondary" onClick={() => setDialogOpen(false)}>
                Keep editing
              </Button>
              <Button onClick={() => setDialogOpen(false)}>Confirm figures</Button>
            </>
          }
        >
          Confirmed figures are added to the ledger.
        </Dialog>
      </Section>

      <Section title="Progress and dates">
        <SegmentedBar done={2} waiting={1} total={5} />
        <SegmentedBar done={3} total={3} />
        <SegmentedBar done={0} total={3} />
        <Row>
          <DateBlock date="2026-09-09" />
          <DateBlock date={null} />
        </Row>
      </Section>

      <Section title="Empty, loading and error">
        <Card>
          <EmptyState
            message="No projects this term."
            actionLabel="Create project"
            onAction={() => {}}
          />
        </Card>
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton shape="card" />
          <div>
            <Skeleton shape="row" />
            <Skeleton shape="row" />
          </div>
        </div>
        <InlineError what="Upload failed" onRetry={() => {}} />
      </Section>
    </main>
  );
}

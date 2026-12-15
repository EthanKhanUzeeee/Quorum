import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
import { EmptyState } from '../../components/empty-state';
import { PillTabs } from '../../components/pill-tabs';
import { DocumentsTab } from './documents/documents-tab';
import type { ProjectWithFiles } from './documents/types';
import { NotesTab } from './notes/notes-tab';
import { OverviewTab } from './overview/overview-tab';
import type { ProjectDetail } from './use-project';

const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'documents', label: 'Documents' },
  { id: 'figures', label: 'Figures' },
  { id: 'notes', label: 'Notes & log' },
] as const;

type TabId = (typeof tabs)[number]['id'];

export function ProjectTabs({ project }: { project: ProjectDetail }) {
  const navigate = useNavigate();
  const rest = useParams()['*'] ?? '';
  const current = tabs.find((tab) => tab.id === rest.split('/')[0])?.id ?? 'overview';
  const base = `/projects/${project.id}`;
  const open = (id: TabId) => void navigate(id === 'overview' ? base : `${base}/${id}`);

  return (
    <div className="flex flex-col gap-4">
      <PillTabs
        label="Project sections"
        tabs={[...tabs]}
        value={current}
        onChange={open}
        className="-mx-1"
      />
      <div role="tabpanel" aria-label={tabs.find((tab) => tab.id === current)?.label}>
        <Routes>
          <Route index element={<OverviewTab project={project} />} />
          {/* The API sends the whole ProjectDetail; the shared type lists only part of it. */}
          <Route
            path="documents"
            element={<DocumentsTab project={project as ProjectWithFiles} />}
          />
          <Route path="figures" element={<EmptyState message="Figures are not built yet." />} />
          <Route path="notes" element={<NotesTab project={project} />} />
          <Route path="*" element={<Navigate to={base} replace />} />
        </Routes>
      </div>
    </div>
  );
}

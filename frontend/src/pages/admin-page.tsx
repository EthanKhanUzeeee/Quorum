import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { PillTabs, type PillTab } from '../components/pill-tabs';
import { RosterTab } from '../features/admin/roster-tab';
import { TermsTab } from '../features/admin/terms-tab';
import { NotFoundPage } from './not-found-page';

type AdminTab = 'roster' | 'terms';

const tabs: PillTab<AdminTab>[] = [
  { id: 'roster', label: 'Roster' },
  { id: 'terms', label: 'Terms' },
];

export function AdminPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab: AdminTab = pathname.startsWith('/admin/terms') ? 'terms' : 'roster';

  return (
    <div className="flex flex-col gap-8">
      {/* On phones the top bar already shows the title. */}
      <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy max-md:sr-only">
        Admin
      </h1>
      <div className="flex flex-col gap-4">
        <PillTabs
          label="Admin sections"
          tabs={tabs}
          value={tab}
          onChange={(id) => void navigate(`/admin/${id}`)}
        />
        <Routes>
          <Route index element={<Navigate to="/admin/roster" replace />} />
          <Route path="roster" element={<RosterTab />} />
          <Route path="terms" element={<TermsTab />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </div>
  );
}

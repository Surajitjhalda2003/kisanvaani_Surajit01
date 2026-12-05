'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Principal, Role } from '@backend/services/access';
import { Button } from '@/components/ui/button';
import { Assistant, type Exchange } from './assistant';
import { AdminSummary, ExpertQueue, FarmerRecords, OfficerDistrict } from './dashboards';

type TabId = 'assistant' | 'records' | 'questions';

const ROLE_LABEL: Record<Role, string> = {
  farmer: 'Farmer',
  field_officer: 'Field officer',
  expert: 'Crop expert',
  admin: 'Administrator',
};

const ROLE_HINT: Record<Role, string> = {
  farmer: 'Ask about prices, your orders, loans and schemes. Each answer shows the records it used.',
  field_officer: 'Check the farmers in your district and ask questions on their behalf.',
  expert: 'Review the crop questions that have been sent to you.',
  admin: 'See a summary of activity across the platform.',
};

const TABS_BY_ROLE: Record<Role, Array<{ id: TabId; label: string }>> = {
  farmer: [
    { id: 'assistant', label: 'Assistant' },
    { id: 'questions', label: 'My questions' },
  ],
  field_officer: [
    { id: 'records', label: 'District' },
    { id: 'assistant', label: 'Assistant' },
  ],
  expert: [{ id: 'records', label: 'Queue' }],
  admin: [{ id: 'records', label: 'Summary' }],
};

function RecordsPanel({ principal }: { principal: Principal }) {
  switch (principal.role) {
    case 'farmer':
      return <FarmerRecords principalId={principal.id} />;
    case 'field_officer':
      return <OfficerDistrict principalId={principal.id} />;
    case 'expert':
      return <ExpertQueue principalId={principal.id} />;
    case 'admin':
      return <AdminSummary principalId={principal.id} />;
  }
}

export function Workspace({ principal }: { principal: Principal }) {
  const router = useRouter();
  const tabs = TABS_BY_ROLE[principal.role];
  const [activeTab, setActiveTab] = useState<TabId>(tabs[0].id);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);

  async function signOut() {
    await fetch('/api/session', { method: 'DELETE' });
    router.refresh();
  }

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div className="kisan-grid pointer-events-none fixed inset-0 opacity-50" />
      <nav className="relative z-10 h-19 border-b border-border bg-[#0c1f4d]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-340 items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-[#f2a900] font-mono text-xl font-bold text-[#09204e]">KV</span>
            <span className="text-xl font-bold tracking-tight">KisanVaani</span>
          </div>
          <div className="flex items-center gap-5 text-sm">
            <span>{principal.name} ({principal.role === 'farmer' ? 'farmer' : ROLE_LABEL[principal.role].toLowerCase()})</span>
            <Button variant="ghost" size="sm" onClick={signOut} className="h-auto rounded-none px-0 text-foreground hover:bg-transparent hover:text-[#ffcf57]">
              Logout
            </Button>
          </div>
        </div>
      </nav>
      <div className="relative z-10 mx-auto max-w-205 px-4 pt-5 sm:px-0">
        <div role="tablist" aria-label="Workspace sections" className="grid grid-cols-2 gap-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-12.25 rounded-t-[16px] rounded-b-[16px] px-4 py-3 text-lg font-bold transition-colors ${
              activeTab === tab.id ? 'bg-[#263d82] text-white' : 'bg-[#263b73] text-white/90 hover:bg-[#2d467f]'
            }`}
          >
            {tab.label === 'Assistant' ? 'Ask' : tab.label}
          </button>
        ))}
      </div>

      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab.id}`}
          hidden={activeTab !== tab.id}
          className="pt-1"
        >
          {tab.id === 'assistant' || tab.id === 'questions' ? (
            <Assistant
              language={principal.language}
              view={tab.id === 'questions' ? 'questions' : 'ask'}
              exchanges={exchanges}
              setExchanges={setExchanges}
            />
          ) : (
            <RecordsPanel principal={principal} />
          )}
        </div>
      ))}
      </div>
    </main>
  );
}

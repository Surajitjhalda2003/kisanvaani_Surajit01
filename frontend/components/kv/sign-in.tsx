'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Principal, Role } from '@backend/services/access';
import { Button } from '@/components/ui/button';

const ROLE_LABEL: Record<Role, string> = {
  farmer: 'Farmer',
  field_officer: 'Field officer',
  expert: 'Crop expert',
  admin: 'Administrator',
};

export function SignIn({ accounts }: { accounts: Principal[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');

  async function signIn(userId: string) {
    setPendingId(userId);
    setError(null);
    const response = await fetch('/api/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ userId, password }),
    });
    setPendingId(null);
    if (!response.ok) {
      setError('Could not sign in. Try another account.');
      return;
    }
    router.refresh();
  }

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div className="kisan-grid pointer-events-none absolute inset-0" />
      <nav className="relative z-10 border-b border-border">
        <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center border border-[#b9a6ff]/50 bg-[#32009e]/40 font-mono text-sm font-bold text-[#d9ccff]">K</span>
            <span className="font-semibold tracking-tight">KisanVaani</span>
          </div>
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground sm:block">Farm intelligence</span>
        </div>
      </nav>

      <div className="relative z-10 mx-auto grid min-h-[calc(100dvh-72px)] max-w-[1360px] items-center gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[1.05fr_.95fr]">
        <header className="max-w-3xl">
          <p className="mb-5 font-mono text-xs uppercase tracking-[0.16em] text-[#a27bff]">KisanVaani / Advisory network</p>
          <h1 className="text-balance text-5xl font-bold leading-[0.95] tracking-[-0.055em] sm:text-7xl lg:text-[88px]">
            From farm signals to better decisions.
          </h1>
          <p className="mt-7 max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            One shared view of mandi prices, orders, finance, schemes and crop care. Choose a demo role to enter the workspace.
          </p>
        </header>

        <section aria-labelledby="accounts-heading" className="border-t border-border">
          <div className="flex items-end justify-between border-b border-border py-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Demo access</p>
              <h2 id="accounts-heading" className="mt-1 text-xl font-semibold">Choose an account</h2>
            </div>
            <span className="size-2 rounded-full bg-[#44e6b0] shadow-[0_0_18px_rgba(68,230,176,.7)]" aria-label="System available" />
          </div>
          <label className="block border-b border-border py-4">
            <span className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Demo password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-12 w-full rounded-md border border-[#526899]/40 bg-[#263b73]/60 px-4 text-white outline-none focus-visible:border-[#ffc21c]"
              placeholder="Enter the configured demo password"
            />
          </label>
          <ul className="divide-y divide-border">
            {accounts.map((account) => (
              <li key={account.id}>
                <Button
                  variant="outline"
                  className="group h-auto w-full justify-between rounded-none border-0 bg-transparent px-1 py-5 text-left hover:bg-[#a27bff]/5"
                  onClick={() => signIn(account.id)}
                  disabled={pendingId !== null}
                >
                  <span className="flex flex-col items-start gap-1">
                    <span className="font-medium text-foreground">{account.name}</span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
                      {ROLE_LABEL[account.role]} / {account.id}{account.district ? ` / ${account.district}` : ''}
                    </span>
                  </span>
                  <span className="text-[#b9a6ff] transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {error ? (
        <p role="alert" className="absolute bottom-5 left-5 z-20 text-sm text-[#ff4d6d]">{error}</p>
      ) : null}
    </main>
  );
}

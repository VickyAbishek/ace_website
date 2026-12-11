import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/shell/sign-out-button';
import { Alert } from '@/components/ui/alert';
import { homePathFor } from '@/lib/auth/routes';
import { getMe } from '@/lib/auth/session';
import { SUPPORT_PHONE } from '@/lib/errors';
import { AuthCard, HourglassIcon } from '../auth-card';
import { AutoRefresh } from './auto-refresh';

export const metadata: Metadata = { title: 'Waiting for approval' };

export default async function PendingPage() {
  const me = await getMe();
  if (!me) redirect('/login');
  if (me.status === 'active' || me.status === 'disabled') redirect(homePathFor(me));

  const linked = me.status === 'pending';
  return (
    <AuthCard tone="info" icon={HourglassIcon}>
      <AutoRefresh seconds={30} />
      <div>
        <h1 className="font-serif text-2xl font-bold">Waiting for approval</h1>
        <p className="mt-1.5 text-ink-3">
          You&apos;re signed in as <b className="text-ink">{me.email}</b>, but this account isn&apos;t linked
          to an ACE batch yet.
        </p>
      </div>
      <Alert tone="info">
        <span>
          {linked
            ? "The ACE office has been told. This page opens your dashboard by itself once you're approved."
            : 'We could not match this Google account to anyone at ACE. Call the office so they can link it.'}
        </span>
      </Alert>
      <div className="flex flex-wrap items-center gap-3">
        <SignOutButton label="Use another account" variant="default" />
        <span className="flex-1" />
        <a className="text-sm text-ink underline" href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`}>
          Call {SUPPORT_PHONE}
        </a>
      </div>
    </AuthCard>
  );
}

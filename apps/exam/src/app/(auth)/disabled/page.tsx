import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/shell/sign-out-button';
import { Alert } from '@/components/ui/alert';
import { homePathFor } from '@/lib/auth/routes';
import { getMe } from '@/lib/auth/session';
import { SUPPORT_PHONE } from '@/lib/errors';
import { AuthCard, BanIcon } from '../auth-card';

export const metadata: Metadata = { title: 'Access not approved' };

/** Shown to disabled and rejected people, with the admin's message if one was given (PLAN §8.1, ADM-16). */
export default async function DisabledPage() {
  const me = await getMe();
  if (!me) redirect('/login');
  if (me.status !== 'disabled') redirect(homePathFor(me));

  return (
    <AuthCard tone="bad" icon={BanIcon}>
      <div>
        <h1 className="font-serif text-2xl font-bold">Access not approved</h1>
        <p className="mt-1.5 text-ink-3">
          You&apos;re signed in as <b className="text-ink">{me.email}</b>.
        </p>
      </div>
      {me.statusReason ? (
        <Alert tone="warn">
          <div>
            <b>Message from the ACE office</b>
            <br />
            {me.statusReason}
          </div>
        </Alert>
      ) : (
        <p className="text-sm text-ink-3">This account can&apos;t use ACE tests right now.</p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <SignOutButton variant="default" />
        <span className="flex-1" />
        <a className="text-sm text-ink underline" href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`}>
          Think this is a mistake? Call the office
        </a>
      </div>
    </AuthCard>
  );
}

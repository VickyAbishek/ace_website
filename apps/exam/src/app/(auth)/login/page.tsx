import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Lockup } from '@/components/lockup';
import { SignInArt } from '@/components/sign-in-art';
import { Alert } from '@/components/ui/alert';
import { passwordLoginEnabled } from '@/lib/auth/password-login';
import { homePathFor, safeNextPath } from '@/lib/auth/routes';
import { getMe } from '@/lib/auth/session';
import { SUPPORT_PHONE } from '@/lib/errors';
import { GoogleButton } from './google-button';
import { PasswordForm } from './password-form';

export const metadata: Metadata = { title: 'Sign in' };

const ERRORS: Record<string, string> = {
  callback: 'Google sign-in did not finish. Try again.',
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === 'string' ? params.next : null);
  const me = await getMe();
  if (me) redirect(me.status === 'active' && next ? next : homePathFor(me));
  const error = typeof params.error === 'string' ? ERRORS[params.error] : undefined;

  return (
    <div className="flex min-h-svh flex-col bg-surface md:grid md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="relative min-h-[300px] flex-auto overflow-hidden bg-ink md:min-h-[240px]">
        <SignInArt />
      </div>
      <main
        id="main"
        className="relative -mt-[22px] flex flex-col gap-[22px] rounded-t-[22px] bg-surface px-5 pt-[26px] pb-[22px] md:mt-0 md:gap-10 md:rounded-none md:px-14 md:pt-11 md:pb-9"
      >
        <Lockup />
        <div className="flex w-full max-w-[400px] flex-col gap-[18px] md:my-auto">
          <div>
            <h1 className="font-serif text-[29px] leading-[1.12] font-bold tracking-[-.012em] md:text-4xl">
              Sign in to your tests
            </h1>
            <p className="mt-2.5 text-[15.5px] text-ink-3">Use the Google account you gave the ACE office.</p>
          </div>
          {error ? (
            <Alert tone="err" live>
              <span>{error}</span>
            </Alert>
          ) : null}
          <GoogleButton next={next} />
          <p className="max-w-[44ch] text-[13.5px] text-ink-3">
            New here? Sign in once and the office will approve your account. Your tests appear after that.
          </p>
          {passwordLoginEnabled() ? <PasswordForm next={next} /> : null}
        </div>
        <p className="mt-auto max-w-[400px] border-t border-line pt-4 text-[13px] text-ink-3 md:mt-0">
          Need help signing in? Call the ACE office on{' '}
          <a
            className="whitespace-nowrap text-ink underline"
            href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`}
          >
            {SUPPORT_PHONE}
          </a>
          . Read the{' '}
          <a className="text-ink underline" href="https://www.acegroupofinstitute.in/privacy">
            privacy notice
          </a>
          .
        </p>
      </main>
    </div>
  );
}

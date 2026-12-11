import { redirect } from 'next/navigation';
import { homePathFor } from '@/lib/auth/routes';
import { getMe } from '@/lib/auth/session';

/** Send each person to where they belong: sign-in, their role's home, or the pending/disabled page. */
export default async function Home() {
  const me = await getMe();
  redirect(me ? homePathFor(me) : '/login');
}

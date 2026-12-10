import { redirect } from 'next/navigation';

// Phase 1 routes signed-in people to /s, /t or /a by role; until then, start at sign-in.
export default function Home() {
  redirect('/login');
}

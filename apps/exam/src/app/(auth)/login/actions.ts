'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { FormState } from '@/components/ui/form-state';
import { passwordLoginEnabled } from '@/lib/auth/password-login';
import { safeNextPath } from '@/lib/auth/routes';
import { createClient } from '@/lib/supabase/server';

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(200),
  next: z.string().max(500).optional(),
});

export async function passwordSignIn(_prev: FormState, form: FormData): Promise<FormState> {
  if (!passwordLoginEnabled()) return { ok: false, message: 'Password sign-in is turned off.' };
  const parsed = schema.safeParse({
    email: form.get('email'),
    password: form.get('password'),
    next: form.get('next') || undefined,
  });
  if (!parsed.success) return { ok: false, message: 'Enter an email and password.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { ok: false, message: 'That email and password did not match.' };
  redirect(safeNextPath(parsed.data.next) ?? '/');
}

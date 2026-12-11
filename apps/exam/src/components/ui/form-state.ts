/** What every Server Action returns to its form: a message to show, and whether it worked. */
export type FormState = { ok: boolean; message: string } | null;
export const initialFormState: FormState = null;

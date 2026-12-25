import { z } from 'zod';

/**
 * A numeric key bound: a number, or text that is a number. Blank text is refused, never read as 0
 * (`Number('')` is 0, which would silently make 0 the correct answer; SECURITY-REVIEW A3).
 */
const bound = z.union([
  z.number().finite(),
  z
    .string()
    .trim()
    .regex(/^-?\d+(\.\d+)?$/, 'Enter a number.')
    .transform(Number),
]);

/** A corrected key for one test item: options, a numeric range, or null to go back to the question's key. */
export const keySchema = z.union([
  z.object({ correct_option_ids: z.array(z.string().min(1).max(40)).min(1).max(6) }),
  z
    .object({ numeric_min: bound, numeric_max: bound })
    .refine((k) => k.numeric_min <= k.numeric_max, 'The minimum must not be above the maximum.'),
  z.null(),
]);

export type CorrectedKey = z.infer<typeof keySchema>;

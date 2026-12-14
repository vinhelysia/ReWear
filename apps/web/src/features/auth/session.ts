import { z } from "zod";

export const sessionSchema = z.object({
  id: z.string().min(1), name:z.string().optional(), email:z.string().optional(),
  role: z.enum(["DONOR", "RECEIVER", "ORGANIZATION"]).nullable(),
});
export type Session = z.infer<typeof sessionSchema>;
export interface SessionService {
  current(signal?: AbortSignal): Promise<Session | null>;
}

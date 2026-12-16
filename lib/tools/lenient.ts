import { z } from "zod";

// A limit out of range is clamped instead of rejected: "top 30" becomes the maximum allowed,
// and the answer still comes out (a validation error would show up in the chat and cost a retry)
export const lenientInt = (min: number, max: number, fallback: number) =>
  z
    .number()
    .default(fallback)
    .catch(fallback)
    .transform((value) => Math.min(max, Math.max(min, Math.round(value))))
    .describe(`Between ${min} and ${max}`);

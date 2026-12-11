/**
 * Feature switches. Flip one to true and republish to bring a feature back.
 *
 * FAMILY_CIRCLE: the Family tab and everything that syncs with siblings through
 * Supabase (shared call log, whose-turn reminders, shared news). Paused for now:
 * the tab is hidden and nothing is sent to or read from the circle. The code and
 * the database stay as they are, and any circle you joined is remembered.
 */
export const FAMILY_CIRCLE = false;

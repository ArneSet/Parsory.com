/**
 * Shared button skins (Tailwind class strings) so every surface uses the same
 * hierarchy: one high-contrast Mist primary, matte secondaries, quiet ghosts.
 * Size and layout classes are added at the call site.
 */

/**
 * High-contrast Mist-on-Obsidian primary. Solid fill, crisp 1px rim, a tight
 * lift on hover — no gradients, no glare sweeps, no neon bloom.
 */
export const PRIMARY_BUTTON =
  "group/btn relative inline-flex items-center justify-center gap-2 rounded-xl border border-white/90 bg-[#F3F4F8] font-semibold text-[#09090F] shadow-[0_1px_2px_rgba(0,0,0,0.4)] outline-none transition-[background-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-px hover:bg-white hover:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_8px_24px_-10px_rgba(243,244,248,0.35)] active:translate-y-0 active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-[#6A5CFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090F] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:bg-[#F3F4F8] disabled:hover:shadow-[0_1px_2px_rgba(0,0,0,0.4)] disabled:active:scale-100 motion-reduce:transition-none motion-reduce:hover:translate-y-0";

/** Matte surface for high-intent secondary actions. */
export const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#101018] font-semibold text-[#E6E9F5] outline-none transition-[border-color,background-color] duration-200 hover:border-white/[0.18] hover:bg-[#15151F] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 disabled:cursor-not-allowed disabled:opacity-60";

/** Quiet utility action that only gains a surface on hover. */
export const GHOST_BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.06] font-medium text-[#C9CEDB] outline-none transition-[border-color,background-color,color] duration-200 hover:border-white/15 hover:bg-white/[0.05] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 disabled:cursor-not-allowed disabled:opacity-60";

/** Destructive confirmation (revoke / remove). */
export const DANGER_BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 font-semibold text-[#FB7185] outline-none transition-colors duration-200 hover:bg-[#F43F5E]/20 focus-visible:ring-2 focus-visible:ring-[#F43F5E]/60 disabled:cursor-not-allowed disabled:opacity-60";

/** Recessed text input on the canvas tier with a quiet indigo focus ring. */
export const INPUT_FIELD =
  "w-full min-w-0 rounded-xl border border-white/[0.09] bg-[#09090F] text-sm text-[#E6E9F5] placeholder:text-[#9BA3B3]/55 outline-none transition-[border-color,box-shadow] duration-200 focus:border-[#6A5CFF]/70 focus:shadow-[0_0_0_3px_rgba(106,92,255,0.16)]";

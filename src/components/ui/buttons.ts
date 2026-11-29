/**
 * Shared button skins (Tailwind class strings) so every surface uses the same
 * hierarchy: one luminous primary, obsidian-glass secondaries, quiet ghosts.
 * Size and layout classes are added at the call site.
 */

/** Electric Indigo -> Aurora gradient with an inner specular highlight. */
export const PRIMARY_BUTTON =
  "group/btn relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl border border-white/20 bg-[linear-gradient(135deg,#5546FF_0%,#6A5CFF_34%,#8B5CF6_68%,#A855F7_100%)] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-1px_0_rgba(11,11,18,0.25),0_10px_30px_-10px_rgba(106,92,255,0.95),0_0_40px_-14px_rgba(168,85,247,0.9)] outline-none transition-[filter,box-shadow,opacity] duration-300 hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B12] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:brightness-100";

/** Light sweep that crosses a PRIMARY_BUTTON on hover (render as first child). */
export const PRIMARY_BUTTON_SHINE =
  "pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(100deg,transparent_30%,rgba(255,255,255,0.26)_50%,transparent_70%)] transition-transform duration-700 ease-out group-hover/btn:translate-x-full motion-reduce:hidden";

/** Crisp obsidian glass for high-intent secondary actions. */
export const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] font-semibold text-[#E6E9F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md outline-none transition-[border-color,background-color,box-shadow] duration-300 hover:border-white/20 hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 disabled:cursor-not-allowed disabled:opacity-60";

/** Quiet utility action that only gains a surface on hover. */
export const GHOST_BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.06] font-medium text-[#C9CEDB] outline-none transition-[border-color,background-color,color] duration-200 hover:border-white/15 hover:bg-white/[0.05] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 disabled:cursor-not-allowed disabled:opacity-60";

/** Destructive confirmation (revoke / remove). */
export const DANGER_BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 font-semibold text-[#FB7185] outline-none transition-colors duration-200 hover:bg-[#F43F5E]/20 focus-visible:ring-2 focus-visible:ring-[#F43F5E]/60 disabled:cursor-not-allowed disabled:opacity-60";

/** Text input on obsidian with an Electric Indigo focus halo. */
export const INPUT_FIELD =
  "w-full min-w-0 rounded-xl border border-white/10 bg-[#0B0B12]/80 text-sm text-[#E6E9F5] placeholder:text-[#9BA3B3]/60 outline-none transition-[border-color,box-shadow] duration-200 focus:border-[#6A5CFF] focus:shadow-[0_0_0_4px_rgba(106,92,255,0.18)]";

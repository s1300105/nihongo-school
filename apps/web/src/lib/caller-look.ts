import type { Caller } from "@/lib/syllabus/content";

/** Each caller's scenes (Practice, the call itself) in a soft color of their own, with dark ink: Kitsune peach, Tanuki
 * sand, Kappa young leaf, Chochin yellow, Tengu pale rose. Whole class names, so Tailwind finds them. */
export const CALLER_LOOK: Record<Caller, { bg: string; eyebrow: string; ink: string; sub: string; ring: string }> = {
  kitsune: { bg: "bg-[linear-gradient(135deg,#ffeee6_0,#ffdcd2_100%)]", eyebrow: "text-[#c2410c]", ink: "text-[#3f2a22]", sub: "text-[#7c5a4c]", ring: "border-[#7c5a4c]/35 hover:bg-[#7c5a4c]/10" },
  tanuki: { bg: "bg-[linear-gradient(135deg,#fbf1df_0,#f3e1c2_100%)]", eyebrow: "text-[#a16207]", ink: "text-[#3d2f1c]", sub: "text-[#7a6446]", ring: "border-[#7a6446]/35 hover:bg-[#7a6446]/10" },
  kappa: { bg: "bg-[linear-gradient(135deg,#f0f9ea_0,#d9f0d0_100%)]", eyebrow: "text-[#15803d]", ink: "text-[#1f3a24]", sub: "text-[#4d6b52]", ring: "border-[#4d6b52]/35 hover:bg-[#4d6b52]/10" },
  chochin: { bg: "bg-[linear-gradient(135deg,#fff7e0_0,#ffe9b8_100%)]", eyebrow: "text-[#b45309]", ink: "text-[#40301a]", sub: "text-[#7d6440]", ring: "border-[#7d6440]/35 hover:bg-[#7d6440]/10" },
  tengu: { bg: "bg-[linear-gradient(135deg,#fdeeee_0,#f8d9d6_100%)]", eyebrow: "text-[#b91c1c]", ink: "text-[#3f2224]", sub: "text-[#7d5054]", ring: "border-[#7d5054]/35 hover:bg-[#7d5054]/10" },
};

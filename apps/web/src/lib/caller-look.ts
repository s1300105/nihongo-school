import type { Caller } from "@/lib/syllabus/content";

/** Each caller's scenes (Practice, the call itself) in a soft color of their own, with dark ink: Kitsune peach, Tanuki
 * sand, Kappa young leaf, Chochin yellow, Tengu pale rose; N4's guests a pale wash of their town's colour (lib/friends.ts).
 * Whole class names, so Tailwind finds them. */
export const CALLER_LOOK: Record<Caller, { bg: string; eyebrow: string; ink: string; sub: string; ring: string }> = {
  kitsune: { bg: "bg-[linear-gradient(135deg,#ffeee6_0,#ffdcd2_100%)]", eyebrow: "text-[#c2410c]", ink: "text-[#3f2a22]", sub: "text-[#7c5a4c]", ring: "border-[#7c5a4c]/35 hover:bg-[#7c5a4c]/10" },
  tanuki: { bg: "bg-[linear-gradient(135deg,#fbf1df_0,#f3e1c2_100%)]", eyebrow: "text-[#a16207]", ink: "text-[#3d2f1c]", sub: "text-[#7a6446]", ring: "border-[#7a6446]/35 hover:bg-[#7a6446]/10" },
  kappa: { bg: "bg-[linear-gradient(135deg,#f0f9ea_0,#d9f0d0_100%)]", eyebrow: "text-[#15803d]", ink: "text-[#1f3a24]", sub: "text-[#4d6b52]", ring: "border-[#4d6b52]/35 hover:bg-[#4d6b52]/10" },
  chochin: { bg: "bg-[linear-gradient(135deg,#fff7e0_0,#ffe9b8_100%)]", eyebrow: "text-[#b45309]", ink: "text-[#40301a]", sub: "text-[#7d6440]", ring: "border-[#7d6440]/35 hover:bg-[#7d6440]/10" },
  tengu: { bg: "bg-[linear-gradient(135deg,#fdeeee_0,#f8d9d6_100%)]", eyebrow: "text-[#b91c1c]", ink: "text-[#3f2224]", sub: "text-[#7d5054]", ring: "border-[#7d5054]/35 hover:bg-[#7d5054]/10" },
  // N4's guests.
  ittan: { bg: "bg-[linear-gradient(135deg,#faf7ef_0,#ece4cf_100%)]", eyebrow: "text-[#7a6a3e]", ink: "text-[#38321f]", sub: "text-[#6e654b]", ring: "border-[#6e654b]/35 hover:bg-[#6e654b]/10" },
  karakasa: { bg: "bg-[linear-gradient(135deg,#fff0f0_0,#fbd6d6_100%)]", eyebrow: "text-[#be123c]", ink: "text-[#3f1f22]", sub: "text-[#7d4c50]", ring: "border-[#7d4c50]/35 hover:bg-[#7d4c50]/10" },
  zashiki: { bg: "bg-[linear-gradient(135deg,#fdf0ee_0,#f3d3ce_100%)]", eyebrow: "text-[#b42318]", ink: "text-[#3d2220]", sub: "text-[#7a4f4a]", ring: "border-[#7a4f4a]/35 hover:bg-[#7a4f4a]/10" },
  amabie: { bg: "bg-[linear-gradient(135deg,#ebf7f2_0,#cbe9dc_100%)]", eyebrow: "text-[#0f766e]", ink: "text-[#173a31]", sub: "text-[#4a6b61]", ring: "border-[#4a6b61]/35 hover:bg-[#4a6b61]/10" },
  ningyo: { bg: "bg-[linear-gradient(135deg,#fff4e8_0,#fddcb8_100%)]", eyebrow: "text-[#c2410c]", ink: "text-[#40291a]", sub: "text-[#7d5b43]", ring: "border-[#7d5b43]/35 hover:bg-[#7d5b43]/10" },
  oni: { bg: "bg-[linear-gradient(135deg,#fff0eb_0,#fbd5c9_100%)]", eyebrow: "text-[#c2410c]", ink: "text-[#3f241c]", sub: "text-[#7d5245]", ring: "border-[#7d5245]/35 hover:bg-[#7d5245]/10" },
  nekomata: { bg: "bg-[linear-gradient(135deg,#fff9e8_0,#fcebb9_100%)]", eyebrow: "text-[#a16207]", ink: "text-[#3d311a]", sub: "text-[#7a6642]", ring: "border-[#7a6642]/35 hover:bg-[#7a6642]/10" },
  baku: { bg: "bg-[linear-gradient(135deg,#eef1fa_0,#d3daf0_100%)]", eyebrow: "text-[#3d4f86]", ink: "text-[#1f2540]", sub: "text-[#525b7d]", ring: "border-[#525b7d]/35 hover:bg-[#525b7d]/10" },
};

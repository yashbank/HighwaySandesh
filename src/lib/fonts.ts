import { Anek_Devanagari, Mukta, Rozha_One, Tiro_Devanagari_Hindi } from "next/font/google";

const rozha = Rozha_One({ weight: "400", subsets: ["devanagari", "latin"], variable: "--f-rozha", display: "swap" });
const anek = Anek_Devanagari({ subsets: ["devanagari", "latin"], axes: ["wdth"], variable: "--f-anek", display: "swap" });
const mukta = Mukta({ weight: ["400", "600", "700"], subsets: ["devanagari", "latin"], variable: "--f-mukta", display: "swap" });
// Used only by the "classic" font set, so it is not loaded ahead of time.
const tiro = Tiro_Devanagari_Hindi({ weight: "400", subsets: ["devanagari", "latin"], variable: "--f-tiro", display: "swap", preload: false });

export const fontVariables = [rozha, anek, mukta, tiro].map((f) => f.variable).join(" ");

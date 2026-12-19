import { Montserrat, Plus_Jakarta_Sans } from "next/font/google";

const montserrat = Montserrat({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-synapse-heading", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-synapse-sans", display: "swap" });

export const SYNAPSE_FONTS = `${montserrat.variable} ${jakarta.variable}`;

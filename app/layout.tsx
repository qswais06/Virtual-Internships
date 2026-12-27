import type { Metadata } from "next";
import { Geist, Fraunces, Inter, Shantell_Sans } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], preload: false });
// the mentor's handwriting on the board and in the notebook
const hand = Shantell_Sans({ variable: "--font-hand", subsets: ["latin"], preload: false });
export const metadata: Metadata = {
  title: { default: "Virtual internship", template: "%s · Virtual internship" },
  description: "A virtual internship with a company console for managing tasks and interns.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${fraunces.variable} ${inter.variable} ${hand.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">{children}</body>
    </html>
  );
}

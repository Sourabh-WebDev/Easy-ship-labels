import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Easy ship labels",
  description: "Create clean, print-ready courier labels from a photo or text.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

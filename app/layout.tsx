import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "NumberSense · Mental maths",
  description: "Build mental maths fluency with guided lessons, timed practice and friendly challenges.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}

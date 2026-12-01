import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Number Studio · Mental maths",
  description: "Your private mental maths practice studio.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}

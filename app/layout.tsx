import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vector Search Playground",
  description:
    "A beginner-friendly app to learn how AI embeddings and vector databases work.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

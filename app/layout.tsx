import type { Metadata } from "next";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://scouts-topaz-three.vercel.app"),
  title: "1st Kempenfelt Bay Scouting Group - Quartermaster Hub",
  alternates: { canonical: "/" },
  description:
    "Ready for every adventure. Manage Scout equipment, repairs, check-ins and check-outs, QR inventory labels, and packing lists.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AppRouterCacheProvider>{children}</AppRouterCacheProvider>
      </body>
    </html>
  );
}

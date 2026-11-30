import type { Metadata, Viewport } from "next";
import { APP_NAME } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_NAME}: Your data. Your choice.`,
  description: "Where is my information stored online, and how do I delete it?",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f8fb" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        <div id="app">
          {children}
          <div className="footer">{APP_NAME.toUpperCase()} · PROTOTYPE</div>
        </div>
      </body>
    </html>
  );
}

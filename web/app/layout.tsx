import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Telco Şikayetten Aksiyona Çalışma Ekranı",
  description: "Güven temelli telco hiper kişiselleştirme ekranı"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}

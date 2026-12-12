import type { Metadata } from "next";
import { Geist, IBM_Plex_Sans_Thai, Noto_Sans_Thai } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist",
  display: "swap",
});

const ibmPlexSansThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-ibm-plex-sans-thai",
  display: "swap",
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "คณิตศาสตร์ ม.6 | โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  description:
    "ระบบห้องเรียนและการวัดประเมินผลวิชาคณิตศาสตร์ระดับชั้นมัธยมศึกษาปีที่ 6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${geist.variable} ${ibmPlexSansThai.variable} ${notoSansThai.variable}`}
    >
      <body className="min-h-screen editorial-canvas font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Literata, Plus_Jakarta_Sans } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { SettingsSync } from "@/components/settings-sync";
import { SiteHeader } from "@/components/site-header";
import { getDict, isLang, LANGS } from "@/lib/i18n";
import { SITE_URL } from "@/lib/seo";
import { SETTINGS_SCRIPT } from "@/lib/settings";
import "../globals.css";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-jakarta" });
const serif = Literata({ subsets: ["latin"], display: "swap", variable: "--font-literata" });

export async function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const t = getDict(isLang(lang) ? lang : "id");
  return {
    title: { default: t.siteName, template: `%s · ${t.siteName}` },
    description: t.tagline,
    metadataBase: SITE_URL,
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang: raw } = await params;
  const lang = isLang(raw) ? raw : "id";
  return (
    <html lang={lang} suppressHydrationWarning className={`${sans.variable} ${serif.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SETTINGS_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col antialiased">
        <SettingsSync />
        <SiteHeader lang={lang} />
        <main className="flex-1">{children}</main>
        <SiteFooter lang={lang} />
      </body>
    </html>
  );
}

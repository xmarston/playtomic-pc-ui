import "../globals.css";

import { dir } from 'i18next'
import { languages, fallbackLng } from '../i18n/settings'
import { useTranslation } from '../i18n'
import LanguageSelector from '../components/LanguageSelector'
import Analytics from '../components/Analytics'

import { Inter } from 'next/font/google'

const inter = Inter({ subsets: ['latin'] })

export async function generateStaticParams() {
  return languages.map((lng) => ({ lng }))
}

export async function generateMetadata({ params }: {
  params: Promise<{ lng: string }>;
}) {
  let { lng } = await params
  if (languages.indexOf(lng) < 0) lng = fallbackLng
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = await useTranslation(lng, 'common')
  return {
    title: t('title'),
    description: t('description'),
  }
}

export default async function RootLayout({
  children, params }: { children: React.ReactNode, params: Promise<{ lng: string }> }) {
  const { lng } = await params
  return (
    <html lang={lng} dir={dir(lng)}>
      <body
        className={`${inter.className} antialiased`}>
        {children}
        <LanguageSelector />
        <Analytics />
      </body>
    </html>
  );
}

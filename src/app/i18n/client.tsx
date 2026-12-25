'use client'

import { useEffect, useState } from 'react'
import i18next, { FlatNamespace, KeyPrefix } from 'i18next'
import { initReactI18next, useTranslation as useTranslationOrg, UseTranslationOptions, FallbackNs } from 'react-i18next'
import { useCookies } from 'react-cookie'
import resourcesToBackend from 'i18next-resources-to-backend'
import { getOptions, languages, cookieName } from './settings'

const runsOnServerSide = typeof window === 'undefined'

// Initialize i18next without LanguageDetector to prevent hydration mismatch
// The language is determined by the URL path and passed to useTranslation
i18next
    .use(initReactI18next)
    .use(resourcesToBackend((language: string, namespace: string) => import(`./locales/${language}/${namespace}.json`)))
    .init({
        ...getOptions(),
        preload: runsOnServerSide ? languages : []
    })

export function useTranslation<
    Ns extends FlatNamespace,
    KPrefix extends KeyPrefix<FallbackNs<Ns>> = undefined
>(
    lng: string,
    ns?: Ns,
    options?: UseTranslationOptions<KPrefix>,
): { t: ReturnType<typeof useTranslationOrg<Ns, KPrefix>>['t'], i18n: typeof i18next, isReady: boolean } {
    const [cookies, setCookie] = useCookies([cookieName])
    const ret = useTranslationOrg(ns, options)
    const { t, i18n } = ret
    const [isReady, setIsReady] = useState(i18n.resolvedLanguage === lng)

    // Handle language change asynchronously
    useEffect(() => {
        if (lng && i18n.resolvedLanguage !== lng) {
            // Hide the page until i18next (an external system) has loaded the new language
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsReady(false)
            i18n.changeLanguage(lng).then(() => {
                setIsReady(true)
            })
        } else {
            setIsReady(true)
        }
    }, [lng, i18n])

    // Persist language preference in cookie
    useEffect(() => {
        if (cookies.i18next === lng) return
        setCookie(cookieName, lng, { path: '/' })
    }, [lng, cookies.i18next, setCookie])

    return { t, i18n, isReady }
}
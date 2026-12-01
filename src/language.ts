import { useProfile } from './progress'

export type Language = 'en' | 'zh-CN'
const english = (en: string, _zh: string) => en
const chinese = (_en: string, zh: string) => zh

function browserLanguage(): Language {
  for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    if (/^zh(?:-|$)/i.test(tag)) return 'zh-CN'
    if (/^en(?:-|$)/i.test(tag)) return 'en'
  }
  return 'en'
}

export function useLanguage() {
  const language = useProfile().language ?? browserLanguage()
  return { language, t: language === 'zh-CN' ? chinese : english }
}

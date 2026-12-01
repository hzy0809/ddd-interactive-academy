import { Languages } from 'lucide-react'
import { useLanguage } from './language'
import { setLanguage } from './progress'

export function LanguagePicker() {
  const { language, t } = useLanguage()
  return (
    <label className="language-picker">
      <Languages size={16} aria-hidden="true" />
      <select
        aria-label={t('Course language', '课程语言')}
        value={language}
        onChange={(e) => setLanguage(e.target.value === 'zh-CN' ? 'zh-CN' : 'en')}
      >
        <option value="en" lang="en">English</option>
        <option value="zh-CN" lang="zh-CN">简体中文</option>
      </select>
    </label>
  )
}

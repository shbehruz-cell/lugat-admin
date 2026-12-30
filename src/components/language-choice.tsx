import {Choice} from "@/components/form.tsx"
import {rememberLanguage, useContent, useFilters} from "@/lib/content.ts"

export default function LanguageChoice({value}: {value: number}) {
  const {languages} = useContent()
  const filters = useFilters()
  return <Choice className="w-52" label="Til" value={String(value)} options={languages.map((item) => ({value: String(item.id), title: item.title}))} onChange={(language) => {
    rememberLanguage(language)
    filters.set({language})
  }} />
}

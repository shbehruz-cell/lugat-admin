import {useLoaderData, useRouteLoaderData, useSearchParams} from "react-router"
import {list} from "@/lib/api.ts"
import type {IContent, IDictionary, IExample, ILanguage, IMeaning, IPronunciation, IWord} from "@/lib/types.ts"

export const CEFR_LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"]
export const USAGES = ["umumiy", "rasmiy", "so'zlashuv", "ilmiy"]

export async function loadContent(): Promise<IContent> {
  const [dictionaries, languages, words, meanings, examples, pronunciations] = await Promise.all([
    list<IDictionary>("/dictionaries"),
    list<ILanguage>("/languages"),
    list<IWord>("/words"),
    list<IMeaning>("/meanings"),
    list<IExample>("/examples"),
    list<IPronunciation>("/pronunciations"),
  ])
  return {dictionaries, languages, words, meanings, examples, pronunciations}
}

export function useContent() {
  return useRouteLoaderData("root") as IContent
}

export function usePageData<T>() {
  return useLoaderData() as T
}

const DICTIONARY_KEY = "blackpearl-admin-dictionary"
const LANGUAGE_KEY = "blackpearl-admin-language"

function pick<T extends {id: number}>(items: T[], ...ids: (string | null)[]): T | undefined {
  for (const id of ids) {
    const found = items.find((item) => String(item.id) === id)
    if (found) {
      return found
    }
  }

  return undefined
}

export function pickDictionary(dictionaries: IDictionary[], url: string) {
  return pick(dictionaries, new URL(url).searchParams.get("dictionary"), localStorage.getItem(DICTIONARY_KEY))
    ?? dictionaries.find((item) => item.is_active)
    ?? dictionaries[0]
}

export function pickLanguage(languages: ILanguage[], url: string) {
  return pick(languages, new URL(url).searchParams.get("language"), localStorage.getItem(LANGUAGE_KEY)) ?? languages[0]
}

export function rememberDictionary(id: string) {
  localStorage.setItem(DICTIONARY_KEY, id)
}

export function rememberLanguage(id: string) {
  localStorage.setItem(LANGUAGE_KEY, id)
}

/** URL'dagi filtrlar: bo'sh qiymat parametrni o'chiradi */
export function useFilters() {
  const [params, setParams] = useSearchParams()

  function get(key: string) {
    return params.get(key) ?? ""
  }

  function set(changes: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) {
        next.set(key, value)
      } else {
        next.delete(key)
      }
    }

    setParams(next, {replace: true})
  }

  return {get, set}
}

/** Tanlangan lug'atga tegishli yozuvlar */
export function scope(content: IContent, dictionaryId: number | undefined) {
  const words = content.words.filter((word) => word.dictionary_id === dictionaryId)
  const wordIds = new Set(words.map((word) => word.id))
  const meanings = content.meanings.filter((meaning) => wordIds.has(meaning.word_id))
  const meaningIds = new Set(meanings.map((meaning) => meaning.id))
  const examples = content.examples.filter((example) => meaningIds.has(example.meaning_id))
  const pronunciations = content.pronunciations.filter((item) => wordIds.has(item.word_id))
  return {words, meanings, examples, pronunciations}
}

export function countBy<T>(items: T[], key: (item: T) => number) {
  const counts = new Map<number, number>()
  for (const item of items) {
    counts.set(key(item), (counts.get(key(item)) ?? 0) + 1)
  }

  return counts
}

export function nullable(value: string): string | null {
  return value.trim() || null
}

export function optionalNumber(value: string): number | undefined {
  return value.trim() === "" ? undefined : Number(value)
}

export function formatNumber(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ")
}

export function downloadCsv(name: string, rows: string[][]) {
  // = + - @ bilan boshlanadigan katak Excel'da formula bo'lib ishlamasligi uchun
  const safe = (value: string) => /^[=+\-@\t\r]/.test(value) ? "'" + value : value
  const cell = (value: string) => /[",;\n\r]/.test(value) ? "\"" + value.replace(/"/g, "\"\"") + "\"" : value
  const text = rows.map((row) => row.map((value) => cell(safe(value))).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob(["\uFEFF" + text], {type: "text/csv;charset=utf-8"}))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

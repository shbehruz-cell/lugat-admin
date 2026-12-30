/** So'z muharririning holati va uni serverga ketma-ket saqlash */
import {request} from "@/lib/api.ts"
import {nullable, USAGES} from "@/lib/content.ts"
import type {IExample, IMeaning, IPronunciation, IThesaurus, IWord} from "@/lib/types.ts"

export interface IExampleDraft {
  key: number
  id?: number
  value: string
  usage: string
}

export interface IRelationDraft {
  key: number
  id?: number
  type: string
  wordId: string
}

export interface IMeaningDraft {
  key: number
  id?: number
  shortValue: string
  value: string
  normalized: string
  notes: string
  cefr: string
  position: number
  examples: IExampleDraft[]
  relations: IRelationDraft[]
}

export interface IPronunciationDraft {
  key: number
  id?: number
  categoryId: string
  value: string
  audio: string
}

export interface IDraft {
  id?: number
  value: string
  normalized: string
  partOfSpeechId: string
  pronunciations: IPronunciationDraft[]
  meanings: IMeaningDraft[]
}

// crypto.randomUUID http (xavfsiz bo'lmagan) manzilda ishlamaydi, shuning uchun hisoblagich
let lastKey = 0
const nextKey = () => ++lastKey

export const newExample = (): IExampleDraft => ({key: nextKey(), value: "", usage: USAGES[0]})
export const newRelation = (): IRelationDraft => ({key: nextKey(), type: "synonym", wordId: ""})
export const newMeaning = (position: number): IMeaningDraft => ({key: nextKey(), shortValue: "", value: "", normalized: "", notes: "", cefr: "", position, examples: [newExample()], relations: []})
export const newPronunciation = (categoryId: string): IPronunciationDraft => ({key: nextKey(), categoryId, value: "", audio: ""})

export function emptyDraft(categoryId: string): IDraft {
  return {value: "", normalized: "", partOfSpeechId: "", pronunciations: [newPronunciation(categoryId)], meanings: [newMeaning(1)]}
}

export function toDraft(word: IWord, pronunciations: IPronunciation[], meanings: IMeaning[], examples: IExample[][], thesaurus: IThesaurus | null): IDraft {
  return {
    id: word.id,
    value: word.value,
    // qiymatdan farq qilmasa bo'sh ko'rsatiladi: so'z o'zgarsa u ham o'zgaradi
    normalized: word.normalized_value === word.value.toLowerCase() ? "" : word.normalized_value,
    partOfSpeechId: String(word.part_of_speech_id),
    pronunciations: pronunciations.map((item) => ({key: nextKey(), id: item.id, categoryId: String(item.category_id), value: item.value, audio: item.audio ?? ""})),
    meanings: meanings.map((meaning, index) => ({
      key: nextKey(),
      id: meaning.id,
      shortValue: meaning.short_value ?? "",
      value: meaning.value,
      normalized: meaning.normalized_value ?? "",
      notes: meaning.notes ?? "",
      cefr: meaning.cefr_level ?? "",
      position: meaning.position,
      examples: examples[index].map((example) => ({key: nextKey(), id: example.id, value: example.value, usage: example.usage})),
      relations: (thesaurus?.meanings.find((item) => item.id === meaning.id)?.relations ?? []).map((item) => ({key: nextKey(), id: item.id, type: item.type, wordId: String(item.word.id)})),
    })),
  }
}

const wordBody = (draft: IDraft) => ({
  value: draft.value.trim(),
  normalized_value: draft.normalized.trim() || draft.value.trim().toLowerCase(),
  part_of_speech_id: Number(draft.partOfSpeechId),
})
const pronunciationBody = (item: IPronunciationDraft) => ({category_id: Number(item.categoryId), value: item.value.trim(), audio: nullable(item.audio)})
const meaningBody = (item: IMeaningDraft) => ({
  short_value: nullable(item.shortValue),
  value: item.value.trim(),
  normalized_value: nullable(item.normalized),
  notes: nullable(item.notes),
  cefr_level: item.cefr || null,
  position: item.position,
})
const exampleBody = (item: IExampleDraft) => ({value: item.value.trim(), usage: item.usage.trim()})

// yangi va to'ldirilmagan qatorlar saqlanmaydi
const isBlankPronunciation = (item: IPronunciationDraft) => !item.id && !item.value.trim() && !item.audio
const isBlankExample = (item: IExampleDraft) => !item.id && !item.value.trim()
const isBlankRelation = (item: IRelationDraft) => !item.id && !item.wordId
const isBlankMeaning = (item: IMeaningDraft) => !item.id && ![item.shortValue, item.value, item.notes, item.normalized, item.cefr].some((value) => value.trim()) && item.examples.every(isBlankExample) && item.relations.every(isBlankRelation)

export function snapshot(draft: IDraft) {
  return JSON.stringify({
    word: wordBody(draft),
    pronunciations: draft.pronunciations.filter((item) => !isBlankPronunciation(item)).map((item) => [item.id, pronunciationBody(item)]),
    meanings: draft.meanings.filter((item) => !isBlankMeaning(item)).map((item) => [
      item.id,
      meaningBody(item),
      item.examples.filter((example) => !isBlankExample(example)).map((example) => [example.id, exampleBody(example)]),
      item.relations.filter((relation) => !isBlankRelation(relation)).map((relation) => [relation.id, relation.type, relation.wordId]),
    ]),
  })
}

export function validate(draft: IDraft): string {
  if (!draft.value.trim()) {
    return "So'zni yozing"
  }

  if (!draft.partOfSpeechId) {
    return "So'z turini tanlang"
  }

  for (const [index, item] of draft.pronunciations.entries()) {
    if (isBlankPronunciation(item)) {
      continue
    }

    if (!item.value.trim()) {
      return index + 1 + "-talaffuz: transkripsiyani yozing"
    }

    if (!item.categoryId) {
      return index + 1 + "-talaffuz: turini tanlang"
    }
  }

  for (const [index, meaning] of draft.meanings.entries()) {
    if (isBlankMeaning(meaning)) {
      continue
    }

    const name = index + 1 + "-ma'no: "
    if (!meaning.value.trim()) {
      return name + "to'liq ma'noni yozing"
    }

    if (meaning.examples.some((example) => !isBlankExample(example) && (!example.value.trim() || !example.usage.trim()))) {
      return name + "misol matni va qo'llanishi bo'sh bo'lmasin"
    }

    const relations = meaning.relations.filter((item) => !isBlankRelation(item)).map((item) => item.type + ":" + item.wordId)
    if (new Set(relations).size !== relations.length) {
      return name + "bir xil bog'lanish ikki marta qo'shilgan"
    }
  }

  return ""
}

const ids = (items: {id?: number}[]) => new Set(items.map((item) => item.id))

/** Saqlashda serverdan o'chiriladigan yozuvlar soni */
export function countRemoved(saved: IDraft, draft: IDraft) {
  const meaningIds = ids(draft.meanings)
  let count = saved.pronunciations.filter((item) => !ids(draft.pronunciations).has(item.id)).length
  for (const meaning of saved.meanings) {
    const current = draft.meanings.find((item) => item.id === meaning.id)
    count += meaningIds.has(meaning.id) ? 0 : 1
    count += meaning.examples.filter((item) => !ids(current?.examples ?? []).has(item.id)).length
    count += meaning.relations.filter((item) => !ids(current?.relations ?? []).has(item.id)).length
  }

  return count
}

/**
 * draft va saved joyida o'zgartiriladi: har bir muvaffaqiyatli so'rovdan keyin
 * ikkalasi ham yangilanadi, shuning uchun xatodan keyin qayta saqlash nusxa yaratmaydi.
 */
export async function saveDraft(draft: IDraft, saved: IDraft, dictionaryId: number) {
  // 1. o'chirilganlar (misollar ma'nodan oldin: server aks holda ruxsat bermaydi)
  for (const meaning of [...saved.meanings]) {
    const current = draft.meanings.find((item) => item.id === meaning.id)
    for (const example of [...meaning.examples]) {
      if (!current || !ids(current.examples).has(example.id)) {
        await request("/examples/" + example.id, "DELETE")
        meaning.examples.splice(meaning.examples.indexOf(example), 1)
      }
    }

    if (current) {
      for (const relation of [...meaning.relations]) {
        if (!ids(current.relations).has(relation.id)) {
          await request("/meaning-relations/" + relation.id, "DELETE")
          meaning.relations.splice(meaning.relations.indexOf(relation), 1)
        }
      }
    } else {
      await request("/meanings/" + meaning.id, "DELETE")
      saved.meanings.splice(saved.meanings.indexOf(meaning), 1)
    }
  }

  for (const item of [...saved.pronunciations]) {
    if (!ids(draft.pronunciations).has(item.id)) {
      await request("/pronunciations/" + item.id, "DELETE")
      saved.pronunciations.splice(saved.pronunciations.indexOf(item), 1)
    }
  }

  // 2. so'z
  const word = wordBody(draft)
  if (!draft.id) {
    draft.id = (await request<IWord>("/words", "POST", {...word, dictionary_id: dictionaryId})).id
    Object.assign(saved, {id: draft.id, value: draft.value, normalized: draft.normalized, partOfSpeechId: draft.partOfSpeechId, pronunciations: [], meanings: []})
  } else if (JSON.stringify(word) !== JSON.stringify(wordBody(saved))) {
    await request("/words/" + draft.id, "PATCH", word)
    Object.assign(saved, {value: draft.value, normalized: draft.normalized, partOfSpeechId: draft.partOfSpeechId})
  }

  // 3. talaffuzlar
  for (const item of draft.pronunciations) {
    if (isBlankPronunciation(item)) {
      continue
    }

    const body = {word_id: draft.id, ...pronunciationBody(item)}
    const old = saved.pronunciations.find((entry) => entry.id === item.id)
    if (!old) {
      item.id = (await request<IPronunciation>("/pronunciations", "POST", body)).id
      saved.pronunciations.push({...item})
    } else if (JSON.stringify(pronunciationBody(item)) !== JSON.stringify(pronunciationBody(old))) {
      await request("/pronunciations/" + item.id, "PATCH", body)
      Object.assign(old, item)
    }
  }

  // 4. ma'nolar, ularning misollari va bog'lanishlari
  for (const meaning of draft.meanings) {
    if (isBlankMeaning(meaning)) {
      continue
    }

    const body = {word_id: draft.id, ...meaningBody(meaning)}
    let old = saved.meanings.find((entry) => entry.id === meaning.id)
    if (!old) {
      meaning.id = (await request<IMeaning>("/meanings", "POST", body)).id
      old = {...meaning, examples: [], relations: []}
      saved.meanings.push(old)
    } else if (JSON.stringify(meaningBody(meaning)) !== JSON.stringify(meaningBody(old))) {
      await request("/meanings/" + meaning.id, "PATCH", body)
      Object.assign(old, meaning, {examples: old.examples, relations: old.relations})
    }

    for (const example of meaning.examples) {
      if (isBlankExample(example)) {
        continue
      }

      const data = {meaning_id: meaning.id, ...exampleBody(example)}
      const before = old.examples.find((entry) => entry.id === example.id)
      if (!before) {
        example.id = (await request<IExample>("/examples", "POST", data)).id
        old.examples.push({...example})
      } else if (JSON.stringify(exampleBody(example)) !== JSON.stringify(exampleBody(before))) {
        await request("/examples/" + example.id, "PATCH", data)
        Object.assign(before, example)
      }
    }

    for (const relation of meaning.relations) {
      if (isBlankRelation(relation) || relation.id) {
        continue
      }

      relation.id = (await request<{id: number}>("/meaning-relations", "POST", {meaning_id: meaning.id, related_word_id: Number(relation.wordId), type: relation.type})).id
      old.relations.push({...relation})
    }
  }
}

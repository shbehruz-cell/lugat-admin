export const FIELDS = [
  {key: "value", title: "So'z", required: true, aliases: ["value", "word", "so'z", "soz"]},
  {key: "part_of_speech", title: "So'z turi", required: true, aliases: ["part_of_speech", "pos", "so'z turi", "turi"]},
  {key: "short_value", title: "Qisqa ma'no", required: false, aliases: ["short_value", "short", "qisqa"]},
  {key: "meaning", title: "Ma'no", required: true, aliases: ["meaning", "translation", "ma'no", "mano"]},
  {key: "cefr", title: "CEFR daraja", required: false, aliases: ["cefr", "level", "daraja"]},
  {key: "example", title: "Misol", required: false, aliases: ["example", "misol"]},
]

export interface ITable {
  headers: string[]
  records: string[][]
}

function parseCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/)[0] ?? ""
  const delimiter = [",", ";", "\t"].map((item) => ({item, count: firstLine.split(item).length})).sort((a, b) => b.count - a.count)[0].item
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let isQuoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (isQuoted) {
      if (char === "\"" && text[i + 1] === "\"") {
        cell += "\""
        i++
      } else if (char === "\"") {
        isQuoted = false
      } else {
        cell += char
      }
    } else if (char === "\"") {
      isQuoted = true
    } else if (char === delimiter) {
      row.push(cell)
      cell = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") {
        i++
      }

      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else {
      cell += char
    }
  }

  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }

  return rows.filter((item) => item.some((value) => value.trim()))
}

function parseJson(text: string): string[][] {
  const data = JSON.parse(text) as unknown
  const items = Array.isArray(data) ? data : (data as {items?: unknown[]} | null)?.items
  if (!Array.isArray(items) || !items.length) {
    throw new Error("JSON fayl obyektlar ro'yxatidan iborat bo'lishi kerak")
  }

  const headers = [...new Set(items.flatMap((item) => Object.keys(item as object)))]
  return [headers, ...items.map((item) => headers.map((header) => String((item as Record<string, unknown>)[header] ?? "")))]
}

export async function parseFile(file: File): Promise<ITable> {
  const name = file.name.toLowerCase()
  if (!/\.(csv|txt|tsv|json)$/.test(name)) {
    throw new Error("Faqat CSV yoki JSON fayl qo'llab-quvvatlanadi")
  }

  const text = (await file.text()).replace(/^\uFEFF/, "")
  const [headers, ...records] = name.endsWith(".json") ? parseJson(text) : parseCsv(text)
  if (!records.length) {
    throw new Error("Faylda ma'lumot qatorlari topilmadi")
  }

  return {headers, records}
}

export function detectField(header: string) {
  const normalized = header.trim().toLowerCase().replace(/[’‘ʻʼ`]/g, "'")
  return FIELDS.find((field) => field.aliases.includes(normalized))?.key ?? ""
}

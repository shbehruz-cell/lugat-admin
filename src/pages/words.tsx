import {AudioLines, FileText, Pencil, Plus, Trash2} from "lucide-react"
import {Link, type LoaderFunctionArgs, useNavigate} from "react-router"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {DictionaryChoice, Missing} from "@/components/dictionary-gate.tsx"
import {Choice} from "@/components/form.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can, list} from "@/lib/api.ts"
import {countBy, pickDictionary, rememberDictionary, useContent, useFilters, usePageData} from "@/lib/content.ts"
import type {IDictionary, IPartOfSpeech, IWord} from "@/lib/types.ts"

export async function wordsLoader({request: req}: LoaderFunctionArgs) {
  const dictionary = pickDictionary(await list<IDictionary>("/dictionaries"), req.url)
  const partsOfSpeech = dictionary ? await list<IPartOfSpeech>("/parts-of-speech?language_id=" + dictionary.source_language_id) : []
  return {dictionary: dictionary ?? null, partsOfSpeech}
}

export default function Words() {
  const {dictionary, partsOfSpeech} = usePageData<Awaited<ReturnType<typeof wordsLoader>>>()
  const content = useContent()
  const editor = useEditor<object, IWord>({})
  const filters = useFilters()
  const navigate = useNavigate()

  if (!dictionary) {
    return <Missing title="Lug'at yo'q" to="/dictionaries" action="Lug'at qo'shish" />
  }

  const meaningCounts = countBy(content.meanings, (item) => item.word_id)
  const pronunciationCounts = countBy(content.pronunciations, (item) => item.word_id)
  const part = filters.get("part")
  const issue = filters.get("issue")
  const rows = content.words.filter((word) =>
    word.dictionary_id === dictionary.id &&
    (!part || String(word.part_of_speech_id) === part) &&
    (issue !== "no-meanings" || !meaningCounts.has(word.id))
  )
  const partTitle = (id: number) => partsOfSpeech.find((item) => item.id === id)?.title ?? "—"
  const deleting = editor.deleting
  const used = deleting ? (meaningCounts.get(deleting.id) ?? 0) + (pronunciationCounts.get(deleting.id) ?? 0) : 0
  const open = (word: IWord) => navigate("/words/" + word.id)

  return <>
    <PageHeader title="So'zlar" description={dictionary.title + " lug'atidagi so'zlar."}>
      <Button onClick={() => navigate("/words/new?dictionary=" + dictionary.id)} disabled={!can("words:create")}><Plus />So'z qo'shish</Button>
    </PageHeader>

    <DataTable
      rows={rows}
      rowKey={(word) => word.id}
      searchText={(word) => word.value + " " + word.normalized_value}
      searchPlaceholder="So'z qidirish..."
      filters={<>
        <DictionaryChoice value={dictionary.id} onChange={(id) => {
          rememberDictionary(id)
          filters.set({dictionary: id, part: ""})
        }} />
        <Choice className="w-44" label="Turi" value={part} onChange={(value) => filters.set({part: value})} options={[{value: "", title: "Barchasi"}, ...partsOfSpeech.map((item) => ({value: String(item.id), title: item.title}))]} />
        <Choice className="w-48" label="Holat" value={issue} onChange={(value) => filters.set({issue: value})} options={[{value: "", title: "Barchasi"}, {value: "no-meanings", title: "Ma'nosi yo'q"}]} />
      </>}
      columns={[
        {title: "So'z", sort: (word) => word.value, cell: (word) => <Link to={"/words/" + word.id} className="font-medium hover:underline">{word.value}</Link>},
        {title: "Turi", sort: (word) => partTitle(word.part_of_speech_id), cell: (word) => <Badge variant="outline">{partTitle(word.part_of_speech_id)}</Badge>},
        {title: "Ma'nolar", sort: (word) => meaningCounts.get(word.id) ?? 0, cell: (word) => meaningCounts.has(word.id) ? <span className="tabular-nums">{meaningCounts.get(word.id)}</span> : <Badge variant="destructive">yo'q</Badge>},
        {title: "Talaffuz", sort: (word) => pronunciationCounts.get(word.id) ?? 0, cell: (word) => <span className="tabular-nums">{pronunciationCounts.get(word.id) ?? 0}</span>},
      ]}
      actions={(word) => <RowMenu actions={[
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => open(word)},
        {title: "Ma'nolar", icon: <FileText />, onClick: () => navigate("/meanings?dictionary=" + dictionary.id + "&word=" + word.id)},
        {title: "Talaffuzlar", icon: <AudioLines />, onClick: () => navigate("/pronunciations?dictionary=" + dictionary.id + "&word=" + word.id)},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(word), disabled: !can("words:delete"), danger: true},
      ]} />}
      empty="Birinchi so'zni qo'shing yoki import qiling."
    />

    {deleting && <Confirm
      name={deleting.value}
      blocked={used > 0 && "Avval bu so'zning " + (meaningCounts.get(deleting.id) ?? 0) + " ta ma'nosi va " + (pronunciationCounts.get(deleting.id) ?? 0) + " ta talaffuzini o'chiring."}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/words")}
    />}
  </>
}

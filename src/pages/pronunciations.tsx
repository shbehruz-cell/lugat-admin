import {Pencil, Plus, Trash2} from "lucide-react"
import {Link, type LoaderFunctionArgs} from "react-router"
import {PlayButton} from "@/components/audio.tsx"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {DictionaryChoice, Missing} from "@/components/dictionary-gate.tsx"
import {emptyPronunciation, pronunciationForm, PronunciationSheet} from "@/components/entity-forms.tsx"
import {Choice, Combobox} from "@/components/form.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can, list} from "@/lib/api.ts"
import {pickDictionary, rememberDictionary, scope, useContent, useFilters, usePageData} from "@/lib/content.ts"
import type {IDictionary, IPronunciation, IPronunciationCategory} from "@/lib/types.ts"

export async function pronunciationsLoader({request: req}: LoaderFunctionArgs) {
  const dictionary = pickDictionary(await list<IDictionary>("/dictionaries"), req.url)
  const categories = dictionary ? await list<IPronunciationCategory>("/pronunciation-categories?language_id=" + dictionary.source_language_id) : []
  return {dictionary: dictionary ?? null, categories}
}

export default function Pronunciations() {
  const {dictionary, categories} = usePageData<Awaited<ReturnType<typeof pronunciationsLoader>>>()
  const content = useContent()
  const editor = useEditor<typeof emptyPronunciation, IPronunciation>(emptyPronunciation)
  const filters = useFilters()

  if (!dictionary) {
    return <Missing title="Lug'at yo'q" to="/dictionaries" action="Lug'at qo'shish" />
  }

  const own = scope(content, dictionary.id)
  const wordId = filters.get("word")
  const categoryId = filters.get("category")
  const issue = filters.get("issue")
  const rows = own.pronunciations.filter((item) =>
    (!wordId || String(item.word_id) === wordId) &&
    (!categoryId || String(item.category_id) === categoryId) &&
    (!issue || (issue === "no-audio") === !item.audio)
  )
  const wordTitle = (id: number) => own.words.find((word) => word.id === id)?.value ?? ""
  const categoryTitle = (id: number) => categories.find((item) => item.id === id)?.title ?? "—"
  const wordOptions = own.words.map((word) => ({value: String(word.id), title: word.value}))
  const deleting = editor.deleting

  return <>
    <PageHeader title="Talaffuzlar" description={dictionary.title + " lug'atidagi transkripsiya va audiolar."}>
      <Button onClick={() => editor.openCreate({...emptyPronunciation, word_id: wordId})} disabled={!can("pronunciations:create")}><Plus />Talaffuz qo'shish</Button>
    </PageHeader>

    <DataTable
      rows={rows}
      rowKey={(item) => item.id}
      searchText={(item) => item.value + " " + wordTitle(item.word_id)}
      searchPlaceholder="Talaffuz yoki so'z qidirish..."
      filters={<>
        <DictionaryChoice value={dictionary.id} onChange={(id) => {
          rememberDictionary(id)
          filters.set({dictionary: id, word: "", category: ""})
        }} />
        <Combobox className="w-44" label="So'z" placeholder="Barchasi" value={wordId} onChange={(word) => filters.set({word})} options={[{value: "", title: "Barchasi"}, ...wordOptions]} />
        <Choice className="w-40" label="Turi" value={categoryId} onChange={(category) => filters.set({category})} options={[{value: "", title: "Barchasi"}, ...categories.map((item) => ({value: String(item.id), title: item.title}))]} />
        <Choice className="w-40" label="Audio" value={issue} onChange={(value) => filters.set({issue: value})} options={[{value: "", title: "Barchasi"}, {value: "has-audio", title: "Bor"}, {value: "no-audio", title: "Yo'q"}]} />
      </>}
      columns={[
        {title: "So'z", sort: (item) => wordTitle(item.word_id), cell: (item) => <Link to={"/words/" + item.word_id} className="font-medium hover:underline">{wordTitle(item.word_id)}</Link>},
        {title: "Transkripsiya", sort: (item) => item.value, cell: (item) => item.value},
        {title: "Turi", sort: (item) => categoryTitle(item.category_id), cell: (item) => <Badge variant="outline">{categoryTitle(item.category_id)}</Badge>},
        {title: "Audio", cell: (item) => item.audio ? <PlayButton url={item.audio} /> : <Badge variant="destructive">yo'q</Badge>},
      ]}
      actions={(item) => <RowMenu actions={[
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => editor.openEdit(item.id, pronunciationForm(item)), disabled: !can("pronunciations:update")},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(item), disabled: !can("pronunciations:delete"), danger: true},
      ]} />}
    />

    {editor.isOpen && <PronunciationSheet editor={editor} categories={categories} words={wordOptions} />}

    {deleting && <Confirm
      name={deleting.value}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/pronunciations")}
    />}
  </>
}

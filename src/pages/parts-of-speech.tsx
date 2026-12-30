import {Pencil, Plus, Trash2, X} from "lucide-react"
import {useState} from "react"
import type {LoaderFunctionArgs} from "react-router"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {Missing} from "@/components/dictionary-gate.tsx"
import {AreaField, ChoiceField, FormSheet, TextField} from "@/components/form.tsx"
import LanguageChoice from "@/components/language-choice.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can, list} from "@/lib/api.ts"
import {countBy, nullable, optionalNumber, pickLanguage, useContent, usePageData} from "@/lib/content.ts"
import type {ILanguage, IPartOfSpeech, IPropertyCategory, IPropertyCategoryLink} from "@/lib/types.ts"

export async function partsOfSpeechLoader({request}: LoaderFunctionArgs) {
  const language = pickLanguage(await list<ILanguage>("/languages"), request.url)
  if (!language) {
    return {language: null, partsOfSpeech: [] as IPartOfSpeech[], categories: [] as IPropertyCategory[], links: {} as Record<number, IPropertyCategoryLink[]>}
  }

  const [partsOfSpeech, categories] = await Promise.all([
    list<IPartOfSpeech>("/parts-of-speech?language_id=" + language.id),
    list<IPropertyCategory>("/property-categories?language_id=" + language.id),
  ])
  const found = await Promise.all(partsOfSpeech.map((item) => list<IPropertyCategoryLink>("/parts-of-speech/" + item.id + "/property-categories")))
  const links = Object.fromEntries(partsOfSpeech.map((item, index) => [item.id, found[index]]))
  return {language, partsOfSpeech, categories, links}
}

const EMPTY = {title: "", short_title: "", description: "", position: ""}

export default function PartsOfSpeech() {
  const {language, partsOfSpeech, categories, links} = usePageData<Awaited<ReturnType<typeof partsOfSpeechLoader>>>()
  const {words} = useContent()
  const editor = useEditor<typeof EMPTY, IPartOfSpeech>(EMPTY)
  const [categoryId, setCategoryId] = useState("")

  if (!language) {
    return <Missing title="Til yo'q" to="/languages" action="Til qo'shish" />
  }

  const counts = countBy(words, (item) => item.part_of_speech_id)
  const editLinks = editor.editId ? links[editor.editId] ?? [] : []
  const canAssign = can("parts-of-speech:assign-property-category")
  const deleting = editor.deleting

  function edit(item: IPartOfSpeech) {
    setCategoryId("")
    editor.openEdit(item.id, {title: item.title, short_title: item.short_title ?? "", description: item.description ?? "", position: String(item.position)})
  }

  return <>
    <PageHeader title="So'z turlari" description="Grammatik turkumlar (ot, fe'l, sifat...) va ularga biriktirilgan xossalar.">
      <Button onClick={() => editor.openCreate()} disabled={!can("parts-of-speech:create")}><Plus />So'z turi qo'shish</Button>
    </PageHeader>

    <DataTable
      rows={partsOfSpeech}
      rowKey={(item) => item.id}
      searchText={(item) => item.title + " " + (item.short_title ?? "")}
      searchPlaceholder="So'z turi qidirish..."
      filters={<LanguageChoice value={language.id} />}
      columns={[
        {title: "Nomi", sort: (item) => item.title, cell: (item) => <div className="flex flex-col">
          <span className="font-medium">{item.title}</span>
          <span className="max-w-56 truncate text-xs text-muted-foreground">{item.description}</span>
        </div>},
        {title: "Qisqa", cell: (item) => item.short_title || "—"},
        {title: "Xossa kategoriyalari", className: "whitespace-normal", cell: (item) => <div className="flex flex-wrap gap-1">
          {links[item.id]?.map((link) => <Badge key={link.property_category_id} variant="secondary">{link.property_category.title}</Badge>)}
          {!links[item.id]?.length && <span className="text-muted-foreground">—</span>}
        </div>},
        {title: "So'zlar", sort: (item) => counts.get(item.id) ?? 0, cell: (item) => <span className="tabular-nums">{counts.get(item.id) ?? 0}</span>},
        {title: "Tartib", sort: (item) => item.position, cell: (item) => <span className="tabular-nums">{item.position}</span>},
      ]}
      actions={(item) => <RowMenu actions={[
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => edit(item), disabled: !can("parts-of-speech:update")},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(item), disabled: !can("parts-of-speech:delete"), danger: true},
      ]} />}
    />

    {editor.isOpen && <FormSheet
      title={editor.editId ? "So'z turini tahrirlash" : "Yangi so'z turi"}
      description={language.title + " tili uchun"}
      error={editor.error}
      isPending={editor.isPending}
      isDirty={editor.isDirty}
      onClose={editor.close}
      onSubmit={() => editor.save("/parts-of-speech", {
        language_id: language.id,
        title: editor.form.title.trim(),
        short_title: nullable(editor.form.short_title),
        description: nullable(editor.form.description),
        position: optionalNumber(editor.form.position),
      })}
    >
      <TextField label="Nomi" value={editor.form.title} onChange={(title) => editor.patch({title})} placeholder="noun" required maxLength={64} />
      <TextField label="Qisqa nomi" value={editor.form.short_title} onChange={(short_title) => editor.patch({short_title})} placeholder="n." maxLength={16} />
      <AreaField label="Tavsif" value={editor.form.description} onChange={(description) => editor.patch({description})} />
      <TextField label="Tartib raqami" type="number" value={editor.form.position} onChange={(position) => editor.patch({position})} />

      {editor.editId && <div className="flex flex-col gap-3 rounded-lg border p-3">
        <p className="font-medium">Xossa kategoriyalari</p>
        <div className="flex flex-wrap gap-1.5">
          {editLinks.map((link) => <Badge key={link.property_category_id} variant="secondary" className="h-7 gap-1.5 pr-1">
            {link.property_category.title}
            {canAssign && <button type="button" aria-label="Olib tashlash" className="rounded-full p-0.5 hover:text-destructive" onClick={() => editor.send("/parts-of-speech/" + editor.editId + "/property-categories/" + link.property_category_id, "DELETE", undefined, "Olib tashlandi")}>
              <X className="size-3" />
            </button>}
          </Badge>)}
          {!editLinks.length && <p className="text-xs text-muted-foreground">Hali biriktirilmagan</p>}
        </div>
        {canAssign && <div className="flex items-end gap-2">
          <ChoiceField label="Kategoriya biriktirish" value={categoryId} onChange={setCategoryId} options={categories.filter((category) => !editLinks.some((link) => link.property_category_id === category.id)).map((category) => ({value: String(category.id), title: category.title}))} />
          <Button type="button" disabled={!categoryId || editor.isPending} onClick={async () => {
            if (await editor.send("/parts-of-speech/" + editor.editId + "/property-categories", "POST", {property_category_id: Number(categoryId)}, "Biriktirildi")) {
              setCategoryId("")
            }
          }}>Biriktirish</Button>
        </div>}
      </div>}
    </FormSheet>}

    {deleting && <Confirm
      name={deleting.title}
      blocked={counts.has(deleting.id) && "Bu so'z turi " + counts.get(deleting.id) + " ta so'zda ishlatilgan."}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/parts-of-speech")}
    />}
  </>
}

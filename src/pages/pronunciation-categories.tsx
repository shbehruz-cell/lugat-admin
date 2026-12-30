import {Pencil, Plus, Trash2} from "lucide-react"
import type {LoaderFunctionArgs} from "react-router"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {Missing} from "@/components/dictionary-gate.tsx"
import {AreaField, ChipsField, FormSheet, TextField} from "@/components/form.tsx"
import LanguageChoice from "@/components/language-choice.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Button} from "@/components/ui/button.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can, list} from "@/lib/api.ts"
import {countBy, nullable, optionalNumber, pickLanguage, useContent, usePageData} from "@/lib/content.ts"
import type {ILanguage, IPronunciationCategory} from "@/lib/types.ts"

export async function pronunciationCategoriesLoader({request}: LoaderFunctionArgs) {
  const language = pickLanguage(await list<ILanguage>("/languages"), request.url)
  const categories = language ? await list<IPronunciationCategory>("/pronunciation-categories?language_id=" + language.id) : []
  return {language: language ?? null, categories}
}

const EMPTY = {title: "", description: "", position: ""}

export default function PronunciationCategories() {
  const {language, categories} = usePageData<Awaited<ReturnType<typeof pronunciationCategoriesLoader>>>()
  const {pronunciations} = useContent()
  const editor = useEditor<typeof EMPTY, IPronunciationCategory>(EMPTY)

  if (!language) {
    return <Missing title="Til yo'q" to="/languages" action="Til qo'shish" />
  }

  const counts = countBy(pronunciations, (item) => item.category_id)
  const deleting = editor.deleting

  return <>
    <PageHeader title="Talaffuz turlari" description="Talaffuz variantlari, masalan britancha yoki amerikancha.">
      <Button onClick={() => editor.openCreate()} disabled={!can("pronunciation-categories:create")}><Plus />Tur qo'shish</Button>
    </PageHeader>

    <DataTable
      rows={categories}
      rowKey={(item) => item.id}
      searchText={(item) => item.title}
      searchPlaceholder="Tur qidirish..."
      filters={<LanguageChoice value={language.id} />}
      columns={[
        {title: "Nomi", sort: (item) => item.title, cell: (item) => <span className="font-medium">{item.title}</span>},
        {title: "Tavsif", className: "max-w-xs", cell: (item) => <span className="block truncate text-muted-foreground">{item.description || "—"}</span>},
        {title: "Talaffuzlar", sort: (item) => counts.get(item.id) ?? 0, cell: (item) => <span className="tabular-nums">{counts.get(item.id) ?? 0}</span>},
        {title: "Tartib", sort: (item) => item.position, cell: (item) => <span className="tabular-nums">{item.position}</span>},
      ]}
      actions={(item) => <RowMenu actions={[
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => editor.openEdit(item.id, {title: item.title, description: item.description ?? "", position: String(item.position)}), disabled: !can("pronunciation-categories:update")},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(item), disabled: !can("pronunciation-categories:delete"), danger: true},
      ]} />}
    />

    {editor.isOpen && <FormSheet
      title={editor.editId ? "Turni tahrirlash" : "Yangi talaffuz turi"}
      description={language.title + " tili uchun"}
      error={editor.error}
      isPending={editor.isPending}
      isDirty={editor.isDirty}
      onClose={editor.close}
      onSubmit={() => editor.save("/pronunciation-categories", {
        language_id: language.id,
        title: editor.form.title.trim(),
        description: nullable(editor.form.description),
        position: optionalNumber(editor.form.position),
      })}
    >
      <ChipsField label="Tez tanlash" value={editor.form.title} onChange={(title) => editor.patch({title})} options={["UK", "US", "AU"].map((value) => ({value, title: value}))} />
      <TextField label="Nomi" value={editor.form.title} onChange={(title) => editor.patch({title})} placeholder="UK" required maxLength={128} />
      <AreaField label="Tavsif" value={editor.form.description} onChange={(description) => editor.patch({description})} />
      <TextField label="Tartib raqami" type="number" value={editor.form.position} onChange={(position) => editor.patch({position})} />
    </FormSheet>}

    {deleting && <Confirm
      name={deleting.title}
      blocked={counts.has(deleting.id) && "Bu tur " + counts.get(deleting.id) + " ta talaffuzda ishlatilgan."}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/pronunciation-categories")}
    />}
  </>
}

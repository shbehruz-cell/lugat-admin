import {ListPlus, Pencil, Plus, Trash2} from "lucide-react"
import {useState} from "react"
import type {LoaderFunctionArgs} from "react-router"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {Missing} from "@/components/dictionary-gate.tsx"
import {AreaField, FormSheet, SwitchField, TextField} from "@/components/form.tsx"
import LanguageChoice from "@/components/language-choice.tsx"
import {PageHeader, RowMenu} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {useEditor} from "@/hooks/use-editor.ts"
import {can, list} from "@/lib/api.ts"
import {nullable, optionalNumber, pickLanguage, usePageData} from "@/lib/content.ts"
import type {ILanguage, IProperty, IPropertyCategory} from "@/lib/types.ts"

export async function propertiesLoader({request}: LoaderFunctionArgs) {
  const language = pickLanguage(await list<ILanguage>("/languages"), request.url)
  if (!language) {
    return {language: null, categories: [] as IPropertyCategory[], properties: [] as IProperty[]}
  }

  const [categories, properties] = await Promise.all([
    list<IPropertyCategory>("/property-categories?language_id=" + language.id),
    list<IProperty>("/properties"),
  ])
  return {language, categories, properties}
}

const EMPTY = {title: "", description: "", is_mutually_exclusive: false, position: ""}
const EMPTY_PROPERTY = {categoryId: 0, value: "", description: "", position: ""}

export default function Properties() {
  const {language, categories, properties} = usePageData<Awaited<ReturnType<typeof propertiesLoader>>>()
  const editor = useEditor<typeof EMPTY, IPropertyCategory>(EMPTY)
  const property = useEditor<typeof EMPTY_PROPERTY, IProperty>(EMPTY_PROPERTY)
  const [panelId, setPanelId] = useState(0)

  if (!language) {
    return <Missing title="Til yo'q" to="/languages" action="Til qo'shish" />
  }

  const of = (categoryId: number) => properties.filter((item) => item.categoryId === categoryId)
  const panel = categories.find((item) => item.id === panelId)
  const deleting = editor.deleting

  function addProperty(categoryId: number) {
    property.openCreate({...EMPTY_PROPERTY, categoryId, position: String(of(categoryId).length + 1)})
  }

  return <>
    <PageHeader title="Xossalar" description="Xossa kategoriyalari va ularning qiymatlari (masalan: Sanaladigan, Zamon).">
      <Button onClick={() => editor.openCreate()} disabled={!can("property-categories:create")}><Plus />Kategoriya qo'shish</Button>
    </PageHeader>

    <DataTable
      rows={categories}
      rowKey={(item) => item.id}
      searchText={(item) => item.title + " " + of(item.id).map((entry) => entry.value).join(" ")}
      searchPlaceholder="Kategoriya yoki xossa qidirish..."
      filters={<LanguageChoice value={language.id} />}
      columns={[
        {title: "Kategoriya", sort: (item) => item.title, cell: (item) => <div className="flex flex-col">
          <span className="font-medium">{item.title}</span>
          <span className="max-w-56 truncate text-xs text-muted-foreground">{item.description}</span>
        </div>},
        {title: "Xossalar", className: "whitespace-normal", cell: (item) => <div className="flex flex-wrap items-center gap-1">
          {of(item.id).map((entry) => <Badge key={entry.id} variant="secondary">{entry.value}</Badge>)}
          <Button variant="link" size="sm" onClick={() => setPanelId(panelId === item.id ? 0 : item.id)}>{panelId === item.id ? "Yopish" : "Boshqarish"}</Button>
        </div>},
        {title: "Tanlash", cell: (item) => <Badge variant="outline">{item.is_mutually_exclusive ? "Faqat bittasi" : "Bir nechta"}</Badge>},
        {title: "Tartib", sort: (item) => item.position, cell: (item) => <span className="tabular-nums">{item.position}</span>},
      ]}
      actions={(item) => <RowMenu actions={[
        {title: "Xossa qo'shish", icon: <ListPlus />, onClick: () => {
          setPanelId(item.id)
          addProperty(item.id)
        }, disabled: !can("properties:create")},
        {title: "Tahrirlash", icon: <Pencil />, onClick: () => editor.openEdit(item.id, {title: item.title, description: item.description ?? "", is_mutually_exclusive: item.is_mutually_exclusive, position: String(item.position)}), disabled: !can("property-categories:update")},
        {title: "O'chirish", icon: <Trash2 />, onClick: () => editor.askDelete(item), disabled: !can("property-categories:delete"), danger: true},
      ]} />}
    />

    {panel && <div className="flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">«{panel.title}» xossalari</h2>
        <Button size="sm" onClick={() => addProperty(panel.id)} disabled={!can("properties:create")}><Plus />Xossa</Button>
      </div>
      {of(panel.id).map((item) => <div key={item.id} className="flex items-center gap-2 rounded-lg border py-2 pr-2 pl-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{item.value}</p>
          {item.description && <p className="truncate text-xs text-muted-foreground">{item.description}</p>}
        </div>
        <Badge variant="outline">{item.position}</Badge>
        <Button variant="ghost" size="icon-sm" aria-label="Tahrirlash" disabled={!can("properties:update")} onClick={() => property.openEdit(item.id, {categoryId: item.categoryId, value: item.value, description: item.description ?? "", position: String(item.position)})}><Pencil /></Button>
        <Button variant="ghost" size="icon-sm" aria-label="O'chirish" disabled={!can("properties:delete")} onClick={() => property.askDelete(item)}><Trash2 /></Button>
      </div>)}
      {!of(panel.id).length && <p className="text-sm text-muted-foreground">Hali xossa yo'q</p>}
    </div>}

    {editor.isOpen && <FormSheet
      title={editor.editId ? "Kategoriyani tahrirlash" : "Yangi xossa kategoriyasi"}
      description={language.title + " tili uchun"}
      error={editor.error}
      isPending={editor.isPending}
      isDirty={editor.isDirty}
      onClose={editor.close}
      onSubmit={() => editor.save("/property-categories", {
        language_id: language.id,
        title: editor.form.title.trim(),
        description: nullable(editor.form.description),
        is_mutually_exclusive: editor.form.is_mutually_exclusive,
        position: optionalNumber(editor.form.position),
      })}
    >
      <TextField label="Nomi" value={editor.form.title} onChange={(title) => editor.patch({title})} placeholder="Countability" required maxLength={64} />
      <AreaField label="Tavsif" value={editor.form.description} onChange={(description) => editor.patch({description})} />
      <TextField label="Tartib raqami" type="number" value={editor.form.position} onChange={(position) => editor.patch({position})} />
      <SwitchField label="Faqat bittasi tanlanadi" hint="So'zga shu kategoriyadan bitta xossa beriladi" checked={editor.form.is_mutually_exclusive} onChange={(is_mutually_exclusive) => editor.patch({is_mutually_exclusive})} />
    </FormSheet>}

    {property.isOpen && <FormSheet
      title={property.editId ? "Xossani tahrirlash" : "Yangi xossa"}
      error={property.error}
      isPending={property.isPending}
      isDirty={property.isDirty}
      onClose={property.close}
      onSubmit={() => property.save("/properties", {
        categoryId: property.form.categoryId,
        value: property.form.value.trim(),
        description: nullable(property.form.description),
        position: optionalNumber(property.form.position),
      })}
    >
      <TextField label="Qiymati" value={property.form.value} onChange={(value) => property.patch({value})} placeholder="countable" required maxLength={64} autoFocus />
      <AreaField label="Tavsif" value={property.form.description} onChange={(description) => property.patch({description})} />
      <TextField label="Tartib raqami" type="number" value={property.form.position} onChange={(position) => property.patch({position})} />
    </FormSheet>}

    {property.deleting && <Confirm
      name={property.deleting.value}
      error={property.error}
      isPending={property.isPending}
      onClose={property.cancelDelete}
      onConfirm={() => property.confirmDelete("/properties")}
    />}

    {deleting && <Confirm
      name={deleting.title}
      blocked={of(deleting.id).length > 0 && "Avval bu kategoriyaning " + of(deleting.id).length + " ta xossasini o'chiring."}
      error={editor.error}
      isPending={editor.isPending}
      onClose={editor.cancelDelete}
      onConfirm={() => editor.confirmDelete("/property-categories")}
    />}
  </>
}

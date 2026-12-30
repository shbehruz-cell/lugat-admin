import {Link} from "react-router"
import {Choice} from "@/components/form.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle} from "@/components/ui/empty.tsx"
import {useContent} from "@/lib/content.ts"

export function DictionaryChoice({value, onChange}: {value: number, onChange: (value: string) => void}) {
  const {dictionaries} = useContent()
  return <Choice className="w-56" label="Lug'at" value={String(value)} onChange={onChange} options={dictionaries.map((item) => ({value: String(item.id), title: item.title}))} />
}

export function Missing({title, to, action}: {title: string, to: string, action: string}) {
  return <Empty className="border">
    <EmptyHeader>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>Davom etish uchun avval shuni qo'shing.</EmptyDescription>
    </EmptyHeader>
    <EmptyContent><Button asChild><Link to={to}>{action}</Link></Button></EmptyContent>
  </Empty>
}

import {ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search, X} from "lucide-react"
import {type ReactNode, useState} from "react"
import {Button} from "@/components/ui/button.tsx"
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from "@/components/ui/empty.tsx"
import {Input} from "@/components/ui/input.tsx"
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table.tsx"
import {cn} from "@/lib/utils.ts"

export interface IColumn<T> {
  title: string
  cell: (row: T) => ReactNode
  sort?: (row: T) => string | number
  className?: string
}

interface DataTableProps<T> {
  rows: T[]
  columns: IColumn<T>[]
  rowKey: (row: T) => number | string
  searchText?: (row: T) => string
  searchPlaceholder?: string
  filters?: ReactNode
  actions?: (row: T) => ReactNode
  empty?: string
}

const PAGE_SIZE = 20

export default function DataTable<T>({rows, columns, rowKey, searchText, searchPlaceholder, filters, actions, empty}: DataTableProps<T>) {
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<{column: number, isDesc: boolean} | null>(null)
  const [page, setPage] = useState(0)
  const query = search.trim().toLowerCase()
  const found = query && searchText ? rows.filter((row) => searchText(row).toLowerCase().includes(query)) : rows
  const sortValue = sort ? columns[sort.column]?.sort : undefined
  const sorted = sort && sortValue
    ? [...found].sort((a, b) => {
      const [x, y] = [sortValue(a), sortValue(b)]
      const result = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))
      return sort.isDesc ? -result : result
    })
    : found
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const visible = sorted.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  function toggleSort(column: number) {
    setSort(sort?.column !== column ? {column, isDesc: false} : sort.isDesc ? null : {column, isDesc: true})
    setPage(0)
  }

  return <div className="flex flex-col gap-3">
    {(searchText || filters) && <div className="flex flex-wrap items-center gap-2">
      {searchText && <div className="relative min-w-52 flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(0)
          }}
          placeholder={searchPlaceholder ?? "Qidirish..."}
          aria-label="Qidirish"
          className="px-8"
        />
        {search && <button type="button" onClick={() => setSearch("")} aria-label="Tozalash" className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>}
      </div>}
      <div className="flex flex-wrap gap-2 sm:ml-auto">{filters}</div>
    </div>}

    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            {columns.map((column, index) => {
              const Icon = sort?.column !== index ? ArrowUpDown : sort.isDesc ? ArrowDown : ArrowUp
              return <TableHead key={column.title} className={cn("h-10 px-4", column.className)}>
                {column.sort ? <button type="button" onClick={() => toggleSort(index)} className="-mx-1 flex items-center gap-1.5 rounded px-1 hover:text-foreground">
                  {column.title}
                  <Icon className={cn("size-3.5", sort?.column !== index && "opacity-40")} />
                </button> : column.title}
              </TableHead>
            })}
            {actions && <TableHead className="w-12"><span className="sr-only">Amallar</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((row) => <TableRow key={rowKey(row)}>
            {columns.map((column) => <TableCell key={column.title} className={cn("px-4 py-3", column.className)}>{column.cell(row)}</TableCell>)}
            {actions && <TableCell className="pr-3 text-right">{actions(row)}</TableCell>}
          </TableRow>)}
        </TableBody>
      </Table>
      {visible.length === 0 && <Empty className="border-t py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Search /></EmptyMedia>
          <EmptyTitle>Hech narsa topilmadi</EmptyTitle>
          <EmptyDescription>{query || rows.length ? "Qidiruv yoki filtrni o'zgartirib ko'ring." : empty ?? "Hali yozuv qo'shilmagan."}</EmptyDescription>
        </EmptyHeader>
      </Empty>}
    </div>

    <div className="flex items-center justify-between text-sm text-muted-foreground">
      <p>{sorted.length === rows.length ? rows.length + " ta yozuv" : sorted.length + " / " + rows.length + " ta yozuv"}</p>
      {pages > 1 && <div className="flex items-center gap-2">
        <Button variant="outline" size="icon-sm" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Oldingi sahifa"><ChevronLeft /></Button>
        <span className="tabular-nums">{current + 1} / {pages}</span>
        <Button variant="outline" size="icon-sm" disabled={current === pages - 1} onClick={() => setPage(current + 1)} aria-label="Keyingi sahifa"><ChevronRight /></Button>
      </div>}
    </div>
  </div>
}

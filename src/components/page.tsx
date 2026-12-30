import {MoreHorizontal, TriangleAlert} from "lucide-react"
import {Fragment, type ReactNode} from "react"
import {Alert, AlertDescription} from "@/components/ui/alert.tsx"
import {Button} from "@/components/ui/button.tsx"
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger} from "@/components/ui/dropdown-menu.tsx"

export function PageHeader({title, description, children}: {title: ReactNode, description?: ReactNode, children?: ReactNode}) {
  return <div className="flex flex-wrap items-end justify-between gap-3">
    <div className="flex min-w-0 flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
}

export function ErrorAlert({error}: {error: string}) {
  if (!error) {
    return null
  }

  return <Alert variant="destructive">
    <TriangleAlert />
    <AlertDescription>{error}</AlertDescription>
  </Alert>
}

export interface IRowAction {
  title: string
  icon?: ReactNode
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}

export function RowMenu({actions}: {actions: IRowAction[]}) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon-sm" aria-label="Amallar"><MoreHorizontal /></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-56">
      {actions.map((action) => <Fragment key={action.title}>
        {action.danger && <DropdownMenuSeparator />}
        <DropdownMenuItem disabled={action.disabled} variant={action.danger ? "destructive" : "default"} onSelect={action.onClick}>
          {action.icon}
          {action.title}
        </DropdownMenuItem>
      </Fragment>)}
    </DropdownMenuContent>
  </DropdownMenu>
}

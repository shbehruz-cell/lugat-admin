import {AudioLines, BookOpen, ChevronsUpDown, ExternalLink, FileText, Languages, LayoutDashboard, ListTree, LogOut, type LucideIcon, Quote, Search, ShieldCheck, Shapes, SlidersHorizontal, Tags, Type} from "lucide-react"
import {useEffect, useState} from "react"
import {Link, Outlet, useLocation, useNavigate, useNavigation} from "react-router"
import ThemeToggle from "@/components/theme.tsx"
import {Avatar, AvatarFallback} from "@/components/ui/avatar.tsx"
import {Button} from "@/components/ui/button.tsx"
import {CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, Command} from "@/components/ui/command.tsx"
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger} from "@/components/ui/dropdown-menu.tsx"
import {Separator} from "@/components/ui/separator.tsx"
import {Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger, useSidebar} from "@/components/ui/sidebar.tsx"
import {BASE, canManageAccess, clearToken, getRoles, getUsername, isStaff, SITE_URL} from "@/lib/api.ts"
import {useContent} from "@/lib/content.ts"

interface IItem {
  to: string
  title: string
  icon: LucideIcon
  count?: number
}

function useSections() {
  const content = useContent()
  const sections: {title: string, items: IItem[]}[] = [
    {title: "Umumiy", items: [{to: "/", title: "Boshqaruv paneli", icon: LayoutDashboard}]},
    {title: "Lug'at kontenti", items: [
      {to: "/dictionaries", title: "Lug'atlar", icon: BookOpen, count: content.dictionaries.length},
      {to: "/words", title: "So'zlar", icon: Type, count: content.words.length},
      {to: "/meanings", title: "Ma'nolar", icon: FileText, count: content.meanings.length},
      {to: "/examples", title: "Misollar", icon: Quote, count: content.examples.length},
      {to: "/pronunciations", title: "Talaffuzlar", icon: AudioLines, count: content.pronunciations.length},
    ]},
    {title: "Sozlamalar", items: [
      {to: "/languages", title: "Tillar", icon: Languages, count: content.languages.length},
      {to: "/parts-of-speech", title: "So'z turlari", icon: Shapes},
      {to: "/properties", title: "Xossalar", icon: SlidersHorizontal},
      {to: "/pronunciation-categories", title: "Talaffuz turlari", icon: Tags},
    ]},
  ]
  if (canManageAccess()) {
    sections.push({title: "Xavfsizlik", items: [{to: "/access", title: "Kirish huquqlari", icon: ShieldCheck}]})
  }

  return sections
}

function isActive(pathname: string, to: string) {
  return to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(to + "/")
}

function logout(navigate: ReturnType<typeof useNavigate>) {
  clearToken()
  navigate("/login")
}

function Navigation() {
  const {pathname} = useLocation()
  const navigate = useNavigate()
  const {setOpenMobile} = useSidebar()
  const sections = useSections()
  const username = getUsername()

  return <Sidebar collapsible="icon">
    <SidebarHeader>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" asChild tooltip="BlackPearl Admin">
            <Link to="/">
              <img src={BASE + "/logo.svg"} alt="" className="size-8 shrink-0" />
              <span className="flex flex-col leading-tight">
                <span className="font-semibold">BlackPearl</span>
                <span className="text-xs text-muted-foreground">Admin panel</span>
              </span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>

    <SidebarContent>
      {sections.map((section) => <SidebarGroup key={section.title}>
        <SidebarGroupLabel>{section.title}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {section.items.map((item) => <SidebarMenuItem key={item.to}>
              <SidebarMenuButton asChild isActive={isActive(pathname, item.to)} tooltip={item.title}>
                <Link to={item.to} onClick={() => setOpenMobile(false)}>
                  <item.icon />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
              {item.count !== undefined && <SidebarMenuBadge className="tabular-nums">{item.count}</SidebarMenuBadge>}
            </SidebarMenuItem>)}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>)}
    </SidebarContent>

    <SidebarFooter>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton size="lg" tooltip={username}>
                <Avatar className="size-8 rounded-lg"><AvatarFallback className="rounded-lg">{username.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate font-medium">{username}</span>
                  <span className="truncate text-xs text-muted-foreground">{getRoles().join(", ") || "rolsiz"}</span>
                </span>
                <ChevronsUpDown className="ml-auto" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-56">
              <DropdownMenuLabel>{username}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><a href={SITE_URL} target="_blank" rel="noreferrer"><ExternalLink />Saytni ochish</a></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => logout(navigate)}><LogOut />Chiqish</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
    <SidebarRail />
  </Sidebar>
}

/** Ctrl+K: bo'lim yoki so'zga tez o'tish */
function QuickSearch() {
  const [isOpen, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const navigate = useNavigate()
  const sections = useSections()
  const content = useContent()
  const query = search.trim().toLowerCase()
  const pages = sections.flatMap((section) => section.items).filter((item) => item.title.toLowerCase().includes(query))
  const words = query ? content.words.filter((word) => word.value.toLowerCase().includes(query)).slice(0, 8) : []

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  function go(to: string) {
    setOpen(false)
    setSearch("")
    navigate(to)
  }

  return <>
    <Button variant="outline" className="w-full max-w-64 justify-start font-normal text-muted-foreground" onClick={() => setOpen(true)}>
      <Search />
      Qidirish...
      <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-mono text-[10px] sm:inline">Ctrl K</kbd>
    </Button>
    <CommandDialog open={isOpen} onOpenChange={setOpen} title="Qidirish" description="Bo'lim yoki so'z nomini yozing">
      <Command shouldFilter={false}>
        <CommandInput value={search} onValueChange={setSearch} placeholder="Bo'lim yoki so'z..." />
        <CommandList>
          <CommandEmpty>Topilmadi</CommandEmpty>
          {words.length > 0 && <CommandGroup heading="So'zlar">
            {words.map((word) => <CommandItem key={word.id} value={"word-" + word.id} onSelect={() => go("/words/" + word.id)}>
              <Type />
              {word.value}
              <span className="ml-auto text-xs text-muted-foreground">{content.dictionaries.find((item) => item.id === word.dictionary_id)?.title}</span>
            </CommandItem>)}
          </CommandGroup>}
          {pages.length > 0 && <CommandGroup heading="Bo'limlar">
            {pages.map((item) => <CommandItem key={item.to} value={item.to} onSelect={() => go(item.to)}>
              <item.icon />
              {item.title}
            </CommandItem>)}
          </CommandGroup>}
        </CommandList>
      </Command>
    </CommandDialog>
  </>
}

function NoAccess() {
  const navigate = useNavigate()
  return <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
    <ListTree className="size-10 text-muted-foreground" />
    <h1 className="text-xl font-semibold">Admin panelga ruxsat yo'q</h1>
    <p className="max-w-sm text-sm text-muted-foreground">«{getUsername()}» hisobida boshqaruv ruxsatlari yo'q. Boshqa hisob bilan kiring yoki administratorga murojaat qiling.</p>
    <Button onClick={() => logout(navigate)}><LogOut />Boshqa hisob bilan kirish</Button>
  </div>
}

export default function Shell() {
  const navigation = useNavigation()

  if (!isStaff()) {
    return <NoAccess />
  }

  return <SidebarProvider>
    <Navigation />
    <SidebarInset className="min-w-0">
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
        <SidebarTrigger />
        <Separator orientation="vertical" className="mr-1 data-vertical:h-4 data-vertical:self-center" />
        <QuickSearch />
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" asChild><a href={SITE_URL} target="_blank" rel="noreferrer" aria-label="Saytni ochish"><ExternalLink /><span className="hidden sm:inline">Sayt</span></a></Button>
          <ThemeToggle />
        </div>
        {navigation.state === "loading" && <div className="absolute inset-x-0 bottom-0 h-0.5 animate-pulse bg-primary" />}
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 md:p-8">
        <Outlet />
      </div>
    </SidebarInset>
  </SidebarProvider>
}

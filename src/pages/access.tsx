import {Check, Copy, KeyRound, Plus, RefreshCw, Shield, Trash2, UserPlus} from "lucide-react"
import {useState} from "react"
import {toast} from "sonner"
import Confirm from "@/components/confirm.tsx"
import DataTable from "@/components/data-table.tsx"
import {ChipsField, ChoiceField, FormSheet, TextField} from "@/components/form.tsx"
import {ErrorAlert, PageHeader, RowMenu} from "@/components/page.tsx"
import {Alert, AlertDescription, AlertTitle} from "@/components/ui/alert.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card.tsx"
import {Checkbox} from "@/components/ui/checkbox.tsx"
import {DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger} from "@/components/ui/dropdown-menu.tsx"
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table.tsx"
import {Tabs, TabsContent, TabsList, TabsTrigger} from "@/components/ui/tabs.tsx"
import {useAction} from "@/hooks/use-action.ts"
import {can, getUsername, list, request} from "@/lib/api.ts"
import {usePageData} from "@/lib/content.ts"
import {cn} from "@/lib/utils.ts"

interface IRole {
  id: number
  title: string
  description: string | null
}

interface IPermission {
  id: number
  resource: string
  action: string
  description: string | null
}

interface IUser {
  id: number
  username: string
  first_name: string
  last_name: string
  created_at: string
}

interface IPasswordRequest {
  id: number
  user_id: number
  created_at: string
  user: {id: number, username: string}
}

export async function accessLoader() {
  const [roles, permissions, users, passwordRequests] = await Promise.all([
    list<IRole>("/roles"),
    list<IPermission>("/permissions"),
    list<IUser>("/users"),
    can("password-requests:read") || can("password-requests:update") ? list<IPasswordRequest>("/password-requests?is_resolved=false") : Promise.resolve([]),
  ])
  const [rolePermissions, userRoles] = await Promise.all([
    Promise.all(roles.map((role) => list<{permission_id: number}>("/roles/" + role.id + "/permissions"))),
    Promise.all(users.map((user) => list<{role_id: number}>("/users/" + user.id + "/roles"))),
  ])
  return {
    roles,
    permissions,
    users,
    passwordRequests,
    permissionIds: Object.fromEntries(roles.map((role, index) => [role.id, rolePermissions[index].map((item) => item.permission_id)])) as Record<number, number[]>,
    roleIds: Object.fromEntries(users.map((user, index) => [user.id, userRoles[index].map((item) => item.role_id)])) as Record<number, number[]>,
  }
}

const ACTIONS = [
  {action: "read", title: "Ko'rish"},
  {action: "create", title: "Yaratish"},
  {action: "update", title: "Tahrirlash"},
  {action: "delete", title: "O'chirish"},
]

const RESOURCES: Record<string, string> = {
  dictionaries: "Lug'atlar",
  words: "So'zlar",
  meanings: "Ma'nolar",
  examples: "Misollar",
  pronunciations: "Talaffuzlar",
  "pronunciation-categories": "Talaffuz turlari",
  "parts-of-speech": "So'z turlari",
  properties: "Xossalar",
  "property-categories": "Xossa kategoriyalari",
  "meaning-relations": "Tezaurus",
  languages: "Tillar",
  users: "Foydalanuvchilar",
  roles: "Rollar",
  permissions: "Ruxsatlar",
  "password-requests": "Parol so'rovlari",
  profile: "Profil",
  chats: "Chatlar",
  friends: "Do'stlar",
  games: "O'yinlar",
  rooms: "O'yin xonalari",
  notifications: "Bildirishnomalar",
  "search-history": "Qidiruv tarixi",
  "word-lists": "So'z ro'yxatlari",
  "word-list-items": "Ro'yxat so'zlari",
  "word-list-categories": "Ro'yxat toifalari",
  "word-progress": "O'rganish natijalari",
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const EMPTY_USER = {username: "", first_name: "", last_name: "", phone_number: "", gender: "male", birth_date: "", role_id: ""}

const resourceTitle = (resource: string) => RESOURCES[resource] ?? resource

function generatePassword() {
  const chars = Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => ALPHABET[byte % ALPHABET.length]).join("")
  return chars.slice(0, 3) + "-" + chars.slice(3, 7) + "-" + chars.slice(7)
}

async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast.success("Nusxalandi")
  } catch {
    toast.error("Nusxalab bo'lmadi — matnni qo'lda belgilang")
  }
}

/** Parol ekranda qoladi: foydalanuvchiga yetkazilmaguncha yo'qolib ketmasin */
function Credentials({username, password, onClose}: {username: string, password: string, onClose: () => void}) {
  return <Alert>
    <KeyRound />
    <AlertTitle>{username} uchun vaqtinchalik parol</AlertTitle>
    <AlertDescription className="flex flex-wrap items-center gap-2">
      <code className="rounded bg-muted px-2 py-1 font-mono text-foreground select-all">{password}</code>
      <Button size="sm" variant="outline" onClick={() => copy(password)}><Copy />Nusxa</Button>
      <Button size="sm" variant="ghost" onClick={onClose}>Yashirish</Button>
    </AlertDescription>
  </Alert>
}

export default function Access() {
  const {roles, permissions, users, passwordRequests, permissionIds, roleIds} = usePageData<Awaited<ReturnType<typeof accessLoader>>>()
  const action = useAction()
  const [selectedId, setSelectedId] = useState(0)
  const [drafts, setDrafts] = useState<Record<number, number[]>>({})
  const [roleForm, setRoleForm] = useState<{title: string, description: string, template: string} | null>(null)
  const [userForm, setUserForm] = useState<(typeof EMPTY_USER & {password: string}) | null>(null)
  const [credentials, setCredentials] = useState<{username: string, password: string} | null>(null)
  const [deletingUser, setDeletingUser] = useState<IUser | null>(null)
  const [deletingRole, setDeletingRole] = useState<IRole | null>(null)
  const [reset, setReset] = useState<{userId: number, username: string, requestId?: number} | null>(null)

  const role = roles.find((item) => item.id === selectedId) ?? roles[0]
  const saved = new Set(role ? permissionIds[role.id] ?? [] : [])
  const current = new Set(role ? drafts[role.id] ?? [...saved] : [])
  const added = [...current].filter((id) => !saved.has(id))
  const removed = [...saved].filter((id) => !current.has(id))
  const isDirty = added.length + removed.length > 0
  const userCount = (roleId: number) => users.filter((user) => roleIds[user.id]?.includes(roleId)).length
  const resources = [...new Set(permissions.map((item) => item.resource))].sort((a, b) => resourceTitle(a).localeCompare(resourceTitle(b)))
  const canAssign = can("roles:assign-permission")
  const canAssignRole = can("users:assign-role")

  function toggle(id: number) {
    const next = new Set(current)
    if (!next.delete(id)) {
      next.add(id)
    }

    setDrafts({...drafts, [role.id]: [...next]})
  }

  function discard() {
    setDrafts(Object.fromEntries(Object.entries(drafts).filter(([id]) => Number(id) !== role.id)))
    action.setError("")
  }

  async function assign(roleId: number, ids: number[]) {
    for (const id of ids) {
      await request("/roles/" + roleId + "/permissions", "POST", {permission_id: id})
    }
  }

  async function savePermissions() {
    if (await action.run(async () => {
      await assign(role.id, added)
      for (const id of removed) {
        await request("/roles/" + role.id + "/permissions/" + id, "DELETE")
      }
    }, role.title + " roli yangilandi")) {
      discard()
    }
  }

  async function createRole() {
    if (!roleForm) {
      return
    }

    const title = roleForm.title.trim()
    if (!/^[a-z]+(-[a-z]+)*$/.test(title)) {
      action.setError("Rol nomi faqat kichik lotin harflari va tiredan iborat bo'lishi kerak")
      return
    }

    let id = 0
    if (await action.run(async () => {
      id = (await request<IRole>("/roles", "POST", {title, ...(roleForm.description.trim() && {description: roleForm.description.trim()})})).id
      await assign(id, permissionIds[Number(roleForm.template)] ?? [])
    }, "Rol yaratildi")) {
      setSelectedId(id)
      setRoleForm(null)
    }
  }

  async function createUser() {
    if (!userForm) {
      return
    }

    const {role_id, ...user} = userForm
    const username = user.username.trim()
    if (users.some((item) => item.username === username)) {
      action.setError("Bu foydalanuvchi nomi band")
      return
    }

    let isCreated = false
    const isDone = await action.run(async () => {
      const created = await request<{id: number}>("/users", "POST", {
        ...user,
        username,
        first_name: user.first_name.trim(),
        last_name: user.last_name.trim(),
        phone_number: user.phone_number.trim(),
      })
      isCreated = true
      if (role_id && canAssignRole) {
        await request("/users/" + created.id + "/roles", "POST", {role_id: Number(role_id)})
      }
    }, "Foydalanuvchi yaratildi")
    // rol biriktirish xato bersa ham hisob yaratilgan: parol yo'qolmasin
    if (isDone || isCreated) {
      setCredentials({username, password: user.password})
      setUserForm(null)
    }
  }

  async function resetPassword() {
    if (!reset) {
      return
    }

    const password = generatePassword()
    let isChanged = false
    await action.run(async () => {
      await request("/users/" + reset.userId, "PATCH", {password})
      isChanged = true
      if (reset.requestId) {
        await request("/password-requests/" + reset.requestId, "PATCH", {is_resolved: true})
      }
    }, "Yangi parol o'rnatildi")
    if (isChanged) {
      setCredentials({username: reset.username, password})
      setReset(null)
    }
  }

  function changeRole(userId: number, roleId: number, isChecked: boolean) {
    action.send(isChecked ? "/users/" + userId + "/roles" : "/users/" + userId + "/roles/" + roleId, isChecked ? "POST" : "DELETE", isChecked ? {role_id: roleId} : undefined, "Rol yangilandi")
  }

  const isDialogOpen = Boolean(roleForm || userForm || deletingRole || deletingUser || reset)

  return <>
    <PageHeader title="Kirish huquqlari" description="Kim nimani ko'ra va o'zgartira olishini boshqaring.">
      <Button variant="outline" disabled={!can("users:create")} onClick={() => {
        action.setError("")
        setUserForm({...EMPTY_USER, role_id: String(roles.find((item) => item.title === "learner")?.id ?? ""), password: generatePassword()})
      }}><UserPlus />Foydalanuvchi</Button>
      <Button disabled={!can("roles:create")} onClick={() => {
        action.setError("")
        setRoleForm({title: "", description: "", template: ""})
      }}><Plus />Rol qo'shish</Button>
    </PageHeader>

    {credentials && <Credentials {...credentials} onClose={() => setCredentials(null)} />}
    {!isDialogOpen && <ErrorAlert error={action.error} />}

    {passwordRequests.length > 0 && <Card>
      <CardHeader>
        <CardTitle>Parol tiklash so'rovlari</CardTitle>
        <CardDescription>{passwordRequests.length} ta so'rov kutmoqda</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {passwordRequests.map((item) => <div key={item.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-2 pl-3 text-sm">
          <span className="min-w-0 flex-1"><b>{item.user.username}</b> · {item.created_at.slice(0, 10)}</span>
          <Button size="sm" disabled={!can("users:update") || !can("password-requests:update")} onClick={() => setReset({userId: item.user_id, username: item.user.username, requestId: item.id})}><KeyRound />Yangi parol</Button>
          <Button size="sm" variant="outline" disabled={!can("password-requests:update") || action.isPending} onClick={() => action.send("/password-requests/" + item.id, "PATCH", {is_resolved: true}, "So'rov yopildi")}><Check />Yopish</Button>
        </div>)}
      </CardContent>
    </Card>}

    <Tabs defaultValue="roles" className="gap-4">
      <TabsList>
        <TabsTrigger value="roles">Rollar ({roles.length})</TabsTrigger>
        <TabsTrigger value="users">Foydalanuvchilar ({users.length})</TabsTrigger>
        <TabsTrigger value="permissions">Ruxsatlar ({permissions.length})</TabsTrigger>
      </TabsList>

      <TabsContent value="roles">
        <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <div className="flex flex-col gap-2">
            {roles.map((item) => <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id)
                action.setError("")
              }}
              className={cn("flex items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted/50", item.id === role?.id && "border-primary bg-primary/5")}
            >
              <Shield className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{item.description || "Tavsif yo'q"}</span>
              </span>
              <Badge variant="secondary">{userCount(item.id)}</Badge>
            </button>)}
          </div>

          {role && <Card>
            <CardHeader>
              <CardTitle>{role.title} — ruxsatlar</CardTitle>
              <CardDescription>{current.size} / {permissions.length} yoqilgan{isDirty && " · saqlanmagan o'zgarishlar bor"}</CardDescription>
              <CardAction className="flex gap-2 max-sm:col-span-full max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-3 max-sm:justify-self-start">
                <Button variant="ghost" size="icon" aria-label="Rolni o'chirish" disabled={!can("roles:delete")} onClick={() => {
                  action.setError("")
                  setDeletingRole(role)
                }}><Trash2 /></Button>
                <Button variant="outline" disabled={!isDirty || action.isPending} onClick={discard}>Bekor qilish</Button>
                <Button disabled={!isDirty || action.isPending || !canAssign} onClick={savePermissions}>Saqlash</Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Resurs</TableHead>
                    {ACTIONS.map((item) => <TableHead key={item.action} className="text-center">{item.title}</TableHead>)}
                    <TableHead>Boshqa</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resources.map((resource) => <TableRow key={resource}>
                    <TableCell className="font-medium">{resourceTitle(resource)}</TableCell>
                    {ACTIONS.map((item) => {
                      const permission = permissions.find((entry) => entry.resource === resource && entry.action === item.action)
                      return <TableCell key={item.action} className="text-center">
                        {permission
                          ? <Checkbox checked={current.has(permission.id)} onCheckedChange={() => toggle(permission.id)} disabled={!canAssign} aria-label={resourceTitle(resource) + ": " + item.title} />
                          : <span className="text-muted-foreground/40">—</span>}
                      </TableCell>
                    })}
                    <TableCell className="whitespace-normal">
                      <div className="flex flex-wrap gap-1">
                        {permissions.filter((entry) => entry.resource === resource && !ACTIONS.some((item) => item.action === entry.action)).map((entry) => <Button
                          key={entry.id}
                          size="xs"
                          variant={current.has(entry.id) ? "default" : "outline"}
                          disabled={!canAssign}
                          aria-pressed={current.has(entry.id)}
                          onClick={() => toggle(entry.id)}
                        >{entry.action}</Button>)}
                      </div>
                    </TableCell>
                  </TableRow>)}
                </TableBody>
              </Table>
            </CardContent>
          </Card>}
        </div>
      </TabsContent>

      <TabsContent value="users">
        <DataTable
          rows={users}
          rowKey={(user) => user.id}
          searchText={(user) => user.username + " " + user.first_name + " " + user.last_name}
          searchPlaceholder="Foydalanuvchi qidirish..."
          columns={[
            {title: "Foydalanuvchi", sort: (user) => user.username, cell: (user) => <div className="flex flex-col">
              <span className="font-medium">{user.username}</span>
              <span className="text-xs text-muted-foreground">{user.first_name} {user.last_name}</span>
            </div>},
            {title: "Yaratilgan", sort: (user) => user.created_at, cell: (user) => user.created_at.slice(0, 10)},
            {title: "Rollar", cell: (user) => {
              const titles = roles.filter((item) => roleIds[user.id]?.includes(item.id)).map((item) => item.title).join(", ") || "Rolsiz"
              return canAssignRole ? <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="max-w-56"><span className="truncate">{titles}</span></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-48">
                  {roles.map((item) => <DropdownMenuCheckboxItem key={item.id} checked={Boolean(roleIds[user.id]?.includes(item.id))} disabled={action.isPending} onCheckedChange={(checked) => changeRole(user.id, item.id, checked)}>
                    {item.title}
                  </DropdownMenuCheckboxItem>)}
                </DropdownMenuContent>
              </DropdownMenu> : <Badge variant="secondary">{titles}</Badge>
            }},
          ]}
          actions={(user) => <RowMenu actions={[
            {title: "Yangi parol berish", icon: <KeyRound />, disabled: !can("users:update"), onClick: () => {
              action.setError("")
              setReset({userId: user.id, username: user.username})
            }},
            {title: "O'chirish", icon: <Trash2 />, danger: true, disabled: !can("users:delete") || user.username === getUsername(), onClick: () => {
              action.setError("")
              setDeletingUser(user)
            }},
          ]} />}
        />
      </TabsContent>

      <TabsContent value="permissions">
        <DataTable
          rows={permissions}
          rowKey={(item) => item.id}
          searchText={(item) => item.resource + " " + item.action + " " + resourceTitle(item.resource)}
          searchPlaceholder="Ruxsat qidirish..."
          columns={[
            {title: "Resurs", sort: (item) => resourceTitle(item.resource), cell: (item) => <span className="font-medium">{resourceTitle(item.resource)}</span>},
            {title: "Amal", sort: (item) => item.action, cell: (item) => <Badge variant={item.action === "delete" ? "destructive" : "secondary"}>{item.action}</Badge>},
            {title: "Tavsif", className: "whitespace-normal", cell: (item) => <span className="text-muted-foreground">{item.description || "—"}</span>},
            {title: "Rollar", cell: (item) => roles.filter((entry) => permissionIds[entry.id]?.includes(item.id)).map((entry) => entry.title).join(", ") || "—"},
          ]}
        />
      </TabsContent>
    </Tabs>

    {roleForm && <FormSheet title="Yangi rol" description="Rol — ruxsatlar to'plami." submitText="Yaratish" error={action.error} isPending={action.isPending} onClose={() => setRoleForm(null)} onSubmit={createRole}>
      <TextField label="Rol nomi" value={roleForm.title} onChange={(title) => setRoleForm({...roleForm, title})} placeholder="moderator" hint="Faqat kichik lotin harflari va tire" required maxLength={128} autoFocus />
      <TextField label="Tavsif" value={roleForm.description} onChange={(description) => setRoleForm({...roleForm, description})} />
      <ChipsField label="Ruxsatlarni nusxalash" value={roleForm.template} onChange={(template) => setRoleForm({...roleForm, template})} options={[{value: "", title: "Bo'sh"}, ...roles.map((item) => ({value: String(item.id), title: item.title + " (" + (permissionIds[item.id]?.length ?? 0) + ")"}))]} />
    </FormSheet>}

    {userForm && <FormSheet title="Yangi foydalanuvchi" submitText="Yaratish" error={action.error} isPending={action.isPending} onClose={() => setUserForm(null)} onSubmit={createUser}>
      <TextField label="Login" value={userForm.username} onChange={(username) => setUserForm({...userForm, username})} required maxLength={64} autoFocus />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Ism" value={userForm.first_name} onChange={(first_name) => setUserForm({...userForm, first_name})} required maxLength={32} />
        <TextField label="Familiya" value={userForm.last_name} onChange={(last_name) => setUserForm({...userForm, last_name})} required maxLength={32} />
      </div>
      <TextField label="Telefon" value={userForm.phone_number} onChange={(phone_number) => setUserForm({...userForm, phone_number})} placeholder="+998901234567" required maxLength={32} />
      <div className="grid gap-4 sm:grid-cols-2">
        <ChoiceField label="Jins" value={userForm.gender} onChange={(gender) => setUserForm({...userForm, gender})} options={[{value: "male", title: "Erkak"}, {value: "female", title: "Ayol"}]} />
        <TextField label="Tug'ilgan sana" type="date" value={userForm.birth_date} onChange={(birth_date) => setUserForm({...userForm, birth_date})} required />
      </div>
      {canAssignRole && <ChoiceField label="Rol" value={userForm.role_id} onChange={(role_id) => setUserForm({...userForm, role_id})} options={[{value: "", title: "Rolsiz"}, ...roles.map((item) => ({value: String(item.id), title: item.title}))]} />}
      <div className="flex items-end gap-2">
        <TextField label="Vaqtinchalik parol" value={userForm.password} onChange={(password) => setUserForm({...userForm, password})} required />
        <Button type="button" variant="outline" size="icon" aria-label="Yangi parol yaratish" onClick={() => setUserForm({...userForm, password: generatePassword()})}><RefreshCw /></Button>
      </div>
    </FormSheet>}

    {reset && <Confirm
      name={reset.username}
      title="Yangi parol berilsinmi?"
      description={reset.username + " uchun yangi vaqtinchalik parol o'rnatiladi. Eski paroli ishlamay qoladi."}
      submitText="Parolni o'rnatish"
      error={action.error}
      isPending={action.isPending}
      onClose={() => setReset(null)}
      onConfirm={resetPassword}
    />}

    {deletingUser && <Confirm
      name={deletingUser.username}
      requireName
      warning="Foydalanuvchining ro'yxatlari, o'yin natijalari va rollari ham o'chadi."
      error={action.error}
      isPending={action.isPending}
      onClose={() => setDeletingUser(null)}
      onConfirm={async () => {
        if (await action.send("/users/" + deletingUser.id, "DELETE", undefined, "Foydalanuvchi o'chirildi")) {
          setDeletingUser(null)
        }
      }}
    />}

    {deletingRole && <Confirm
      name={deletingRole.title}
      requireName
      warning={userCount(deletingRole.id) ? userCount(deletingRole.id) + " ta foydalanuvchi bu rolning ruxsatlarini yo'qotadi." : undefined}
      error={action.error}
      isPending={action.isPending}
      onClose={() => setDeletingRole(null)}
      onConfirm={async () => {
        if (await action.send("/roles/" + deletingRole.id, "DELETE", undefined, "Rol o'chirildi")) {
          setDeletingRole(null)
          setSelectedId(0)
        }
      }}
    />}
  </>
}

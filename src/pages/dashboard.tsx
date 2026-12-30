import {AudioLines, BookOpen, CircleCheck, FileText, type LucideIcon, Type} from "lucide-react"
import {Link} from "react-router"
import {PageHeader} from "@/components/page.tsx"
import {Badge} from "@/components/ui/badge.tsx"
import {Button} from "@/components/ui/button.tsx"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/components/ui/card.tsx"
import {Progress} from "@/components/ui/progress.tsx"
import {getUsername} from "@/lib/api.ts"
import {formatNumber, scope, useContent} from "@/lib/content.ts"

function percent(done: number, total: number) {
  return total ? Math.round(done / total * 100) : 100
}

export default function Dashboard() {
  const content = useContent()
  const {dictionaries, words, meanings, examples, pronunciations} = content
  const withExamples = new Set(examples.map((example) => example.meaning_id))
  const stats: {title: string, value: number, hint: string, to: string, icon: LucideIcon}[] = [
    {title: "Lug'atlar", value: dictionaries.length, hint: dictionaries.filter((item) => item.is_active).length + " tasi faol", to: "/dictionaries", icon: BookOpen},
    {title: "So'zlar", value: words.length, hint: "barcha lug'atlarda", to: "/words", icon: Type},
    {title: "Ma'nolar", value: meanings.length, hint: formatNumber(examples.length) + " ta misol", to: "/meanings", icon: FileText},
    {title: "Talaffuzlar", value: pronunciations.length, hint: pronunciations.filter((item) => item.audio).length + " tasida audio", to: "/pronunciations", icon: AudioLines},
  ]
  const quality = [
    {title: "Misolli ma'nolar", value: percent(meanings.filter((item) => withExamples.has(item.id)).length, meanings.length)},
    {title: "CEFR darajali ma'nolar", value: percent(meanings.filter((item) => item.cefr_level).length, meanings.length)},
    {title: "Audioli talaffuzlar", value: percent(pronunciations.filter((item) => item.audio).length, pronunciations.length)},
  ]

  return <>
    <PageHeader title={"Salom, " + getUsername()} description="Lug'at kontentining umumiy holati." />

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => <Link key={stat.title} to={stat.to} className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
        <Card className="h-full transition-colors hover:bg-muted/50">
          <CardHeader>
            <CardDescription className="flex items-center justify-between">
              {stat.title}
              <stat.icon className="size-4" />
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{formatNumber(stat.value)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">{stat.hint}</CardContent>
        </Card>
      </Link>)}
    </div>

    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>To'liqlik</CardTitle>
          <CardDescription>Barcha lug'atlar bo'yicha</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {quality.map((item) => <div key={item.title} className="flex flex-col gap-2">
            <div className="flex justify-between text-sm">
              <span>{item.title}</span>
              <span className="font-medium tabular-nums">{item.value}%</span>
            </div>
            <Progress value={item.value} />
          </div>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sifat nazorati</CardTitle>
          <CardDescription>Tuzatish kerak bo'lgan yozuvlar</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {dictionaries.map((dictionary) => {
            const own = scope(content, dictionary.id)
            const query = "?dictionary=" + dictionary.id + "&issue="
            const issues = [
              {title: "Misoli yo'q ma'nolar", count: own.meanings.filter((item) => !withExamples.has(item.id)).length, to: "/meanings" + query + "no-examples"},
              {title: "CEFR belgilanmagan", count: own.meanings.filter((item) => !item.cefr_level).length, to: "/meanings" + query + "no-cefr"},
              {title: "Audiosi yo'q talaffuzlar", count: own.pronunciations.filter((item) => !item.audio).length, to: "/pronunciations" + query + "no-audio"},
              {title: "Ma'nosi yo'q so'zlar", count: own.words.filter((word) => !own.meanings.some((item) => item.word_id === word.id)).length, to: "/words" + query + "no-meanings"},
            ].filter((issue) => issue.count)
            return <div key={dictionary.id} className="flex flex-col gap-1">
              <p className="text-sm font-medium">{dictionary.title}</p>
              {issues.map((issue) => <div key={issue.title} className="flex items-center gap-2 text-sm">
                <span className="flex-1 text-muted-foreground">{issue.title}</span>
                <Badge variant="secondary" className="tabular-nums">{issue.count}</Badge>
                <Button variant="link" size="sm" asChild><Link to={issue.to}>Ko'rish</Link></Button>
              </div>)}
              {!issues.length && <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><CircleCheck className="size-4 text-emerald-600" />Muammo yo'q</p>}
            </div>
          })}
          {!dictionaries.length && <p className="text-sm text-muted-foreground">Hali lug'at yo'q.</p>}
        </CardContent>
      </Card>
    </div>
  </>
}

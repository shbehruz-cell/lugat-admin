# BlackPearl Admin

Lug'at saytining boshqaruv paneli — asosiy saytdan alohida React loyihasi (Vite, React 19, shadcn/ui, Tailwind 4).

## Ishga tushirish

```bash
pnpm install
pnpm dev        # http://localhost:5175
pnpm build      # natija: dist/
```

Backend ishlab turishi kerak. Sozlamalar (`.env`, namuna: `.env.example`):

| O'zgaruvchi | Vazifasi | Standart |
| --- | --- | --- |
| `BACKEND_URL` | dev serverdagi `/api` va `/uploads` proksisi | `http://127.0.0.1:3001` |
| `VITE_SITE_URL` | "Saytda ko'rish" havolalari | `http://localhost:5173` |

## Tuzilishi

- `src/pages` — sahifalar (lug'atlar, so'zlar, ma'nolar, misollar, talaffuzlar, sozlamalar, kirish huquqlari)
- `src/components` — umumiy jadval, formalar, tasdiqlash oynasi; `ui/` — shadcn komponentlari
- `src/lib` — API mijozi, turlar, ma'lumot yuklash, CSV/JSON o'qish

Ruxsatlar (`resource:action`) interfeysda tugmalarni yopadi; haqiqiy tekshiruv backendda.

## Serverga qo'yish

`pnpm build`, so'ng `dist/` alohida portda (8089) statik beriladi: noma'lum yo'llar `index.html` ga, `/api/` (prefikssiz) va `/uploads/` backendga proksilanadi. Sayt havolalari shu manzilning 8088-portiga boradi (`VITE_SITE_URL` bilan o'zgartiriladi).

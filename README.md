# 🌿 Moje Rostliny — PWA (offline-first)

## Deploy (2 minuty)
1. vercel.com → Add New → Upload (přetáhni složku)
2. Nebo netlify.com → Add new site → Deploy manually

## Notifikace — jak fungují

| Platforma | Typ | Kdy |
|-----------|-----|-----|
| Android Chrome (PWA nainstalovaná) | Periodic Sync | automaticky ~12h na pozadí |
| Ostatní | visibilitychange | při každém otevření (1× denně) |

## Offline funkce
✅ Databáze rostlin, zálivka, hnojení, plán, statistiky
✅ Vlastní offline databáze 15 druhů (bez AI)
✅ Fotky rostlin (uloženy v IndexedDB)
✅ Export/import JSON

❌ AI identifikace (vyžaduje internet + API klíč)
❌ AI diagnostika stavu (vyžaduje internet + API klíč)

## API klíč
Po nasazení: Nastavení → vlož sk-ant-...
Uloží se lokálně v zařízení.

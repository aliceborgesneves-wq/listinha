# Listinha

O caderno de ideias e memórias de um casal. Site estático (PWA) servido pelo GitHub Pages, com dados e fotos no Supabase.

- `index.html`: o app inteiro (visual Planner com divisórias)
- `sw.js` e `manifest.webmanifest`: instalação na tela do celular e abertura offline
- `vendor/`: Leaflet e supabase-js

A chave do Supabase no código é a publicável (pode ficar pública). Os dados só abrem com a senha do casal, protegidos por RLS.

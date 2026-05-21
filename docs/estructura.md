# Estructura del Proyecto DigestDOC


```
DigestDoc/
├── docker-compose.yml
├── README.md
├── backend/
│   ├── tsconfig.json
│   ├── app/
│   │   ├── server.ts
│   │   ├── config/
│   │   ├── db/
│   │   │   └── migrations/
│   │   ├── jobs/
│   │   ├── middleware/
│   │   ├── plugins/
│   │   ├── routes/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── types/
│   │   └── utils/
│   └── test/
├── Docker/
│   ├── db/
│   │   ├── elasticsearch/
│   │   ├── minio/
│   │   ├── nginx/
│   │   ├── postgres/
│   │   ├── qdrant/
│   │   ├── redis/
│   │   └── tika/
├── docs/
│   ├── Agile.md
│   ├── deployment.md
│   ├── Estructura.md
│   ├── idea.md
│   ├── tecnologia.md
│   └── workflow.md
└── frontend/
    ├── index.html
    ├── tsconfig.json
    ├── vite.config.ts
    ├── public/
    └── src/
        ├── App.tsx
        ├── index.css
        ├── main.tsx
        ├── vite-env.d.ts
        ├── components/
        ├── hooks/
        ├── lib/
        ├── pages/
        ├── stores/
        └── themes/
```
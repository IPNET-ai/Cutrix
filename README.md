# Cutrix

ERP en français, administrateur unique. Next.js, TypeScript, Prisma, PostgreSQL.

## Démarrage local

```sh
npm install
cp .env.example .env        # puis choisir ADMIN_PASSWORD
docker compose up -d --wait # base PostgreSQL locale
npm run db:migrate
npm run db:seed             # crée l’administrateur
npm run dev                 # http://localhost:8080
```

## Vérifications

```sh
npm run typecheck
npm test                               # flux métier sur la base cutrix_test (recréée à chaque fois)
npm run build && npx playwright test   # parcours complet dans un navigateur
```

L’état des 12 modules est dans [docs/CAHIER-DES-CHARGES.md](docs/CAHIER-DES-CHARGES.md).

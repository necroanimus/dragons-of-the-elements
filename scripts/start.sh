#!/bin/sh
set -e
mkdir -p /data
npx prisma db push --skip-generate
npx tsx prisma/seed.ts
exec npm run start

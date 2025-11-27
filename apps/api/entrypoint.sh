#!/bin/sh
set -e

echo "📦 [API] Ejecutando Prisma db push..."
npx prisma db push

echo "🚀 [API] Arrancando NestJS..."
node dist/main.js

# apps/api/Dockerfile

# 1) Imagen base
FROM node:20-alpine

# 2) Dependencias del sistema que Prisma/SQLite suelen necesitar
RUN apk add --no-cache openssl libc6-compat

# 3) Carpeta de trabajo
WORKDIR /app

# 4) Copiar package.json / package-lock.json del API e instalar dependencias
COPY package*.json ./
RUN npm install

# 5) Copiar TODO el código de la API (src, prisma, tsconfig, etc.)
COPY . .

# 6) Generar el cliente de Prisma (para que existan Role, MoveType, etc.)
RUN npx prisma generate

# 7) Build de NestJS (usa tsconfig.build.json)
RUN npm run build

# 8) Asegurar permisos del entrypoint
RUN chmod +x ./entrypoint.sh

# 9) Exponer puerto de la API
EXPOSE 3000

# 10) Variables de entorno por defecto dentro del contenedor
#     Recuerda: tu schema.prisma usa provider = "sqlite"
ENV NODE_ENV=production
ENV DATABASE_URL="file:./inventario.db"

# 11) Comando de arranque
#     entrypoint.sh hace:
#       npx prisma db push
#       node dist/main.js
CMD ["./entrypoint.sh"]

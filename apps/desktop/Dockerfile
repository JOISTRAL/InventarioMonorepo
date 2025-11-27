# apps/desktop/Dockerfile

# ===== Etapa 1: build de React/Vite =====
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Si usas Vite:
RUN npm run build
# (si tu script de build se llama distinto, ajústalo)

# ===== Etapa 2: Nginx sirviendo estático =====
FROM nginx:alpine

# Copiamos el build (dist) al directorio público de Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Opcional: config propia de Nginx para SPA
# COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

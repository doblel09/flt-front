FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# NEXT_PUBLIC_* se fija al compilar: es la URL de la API que verá el navegador.
ARG NEXT_PUBLIC_API_URL=http://localhost:5080
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# Origen de las URL temporales de las fotos (Garage): entra en la política de contenido (CSP), que también se fija al compilar.
ARG STORAGE_PUBLIC_ORIGIN=http://localhost:3900
ENV STORAGE_PUBLIC_ORIGIN=$STORAGE_PUBLIC_ORIGIN
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]

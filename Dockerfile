FROM node:14-alpine AS base

RUN apk add --no-cache \
    autoconf \
    automake\
    build-base \
    chromium \
    freetype \
    gcc \
    git \
    harfbuzz \
    libpng-dev \
    libstdc++ \
    nss \
    ttf-freefont \
    vips-dev \
    zlib-dev

FROM base AS build
RUN apk update && apk add --no-cache
ARG NODE_ENV=production
ENV NODE_ENV=${NODE_ENV}

WORKDIR /opt/
COPY package.json package-lock.json ./
RUN npm i
ENV PATH /opt/node_modules/.bin:$PATH
WORKDIR /opt/app
COPY . .
RUN npm run build

# Creating final production image
FROM base
ARG NODE_ENV=production
ENV NODE_ENV=${NODE_ENV}
WORKDIR /opt/
COPY --from=build /opt/node_modules ./node_modules
WORKDIR /opt/app
COPY --from=build /opt/app ./
ENV PATH /opt/node_modules/.bin:$PATH

RUN chown -R node:node /opt/app
USER node
EXPOSE 8082
CMD ["npm", "run", "start"]

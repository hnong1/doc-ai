FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY public ./public
COPY src ./src
COPY tsconfig.json tailwind.config.js postcss.config.js ./
ENV HOST=0.0.0.0
EXPOSE 3000
CMD ["npm", "start"]

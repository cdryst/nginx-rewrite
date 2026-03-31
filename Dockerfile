FROM nginx:alpine

RUN apk add --no-cache nodejs npm

WORKDIR /app
COPY package*.json ./
RUN npm install --production

COPY server.js ./
COPY nginx.conf /etc/nginx/nginx.conf
COPY filter.js /etc/nginx/njs/filter.js

RUN chown -R nginx:nginx /app /etc/nginx

EXPOSE 80 3000

CMD ["sh", "-c", "node server.js & nginx -g 'daemon off;'"]
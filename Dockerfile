FROM node:20-slim AS node_bin
FROM python:3.12-slim
WORKDIR /app
COPY --from=node_bin /usr/local/bin/node /usr/local/bin/node
COPY --from=node_bin /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN cd /app/backend && npm install --omit=dev --no-audit --no-fund
RUN sed -i 's/\r$//' ./start.sh && chmod +x ./start.sh
EXPOSE 8000
CMD ["bash", "./start.sh"]

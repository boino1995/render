FROM node:20-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    git \
    ffmpeg \
    build-essential \
    libxml2-dev \
    libxslt1-dev \
    zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./

RUN npm install express cors

COPY . .

RUN python3 -m pip install --break-system-packages "urllib3<2.0" && \
    python3 -m pip install --break-system-packages "lxml>=5.1.0" && \
    python3 -m pip install --break-system-packages --no-deps git+https://github.com/ImAleeexx/streamlink-drm.git && \
    python3 -m pip install --break-system-packages requests pycryptodome certifi pycountry isodate websocket-client trio trio-websocket urllib3
RUN whereis streamlink
EXPOSE 10000

CMD ["node", "all.cjs"]

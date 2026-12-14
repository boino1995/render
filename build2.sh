#!/usr/bin/env bash
set -o errexit # Exit immediately if a command fails
#sudo apt-get install ffmpeg -y
# 1. Download the file (example using curl)
echo "Downloading custom binary..."
npm install express
npm install cors
python -m  pip install --break-system-packages urllib3
python -m  pip install --break-system-packages "lxml>=5.1.0"
python3 -m  pip install  --break-system-packages --no-deps git+https://github.com/ImAleeexx/streamlink-drm.git
python3 -m  pip install  --break-system-packages requests pycryptodome certifi pycountry isodate websocket-client trio trio-websocket urllib3
#curl -L -o my-binary -H "Authorization: Bearer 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" https://raw.githubusercontent.com/boino1995/files/refs/heads/main/o11
pwd
#curl -L -o /opt/render/project/src/.venv/lib/python3.14/site-packages/streamlink/plugin/api/http_session.py -H "Authorization: Bearer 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"   https://raw.githubusercontent.com/boino1995/files/refs/heads/main/http_session.py

/opt/render/.local/bin/streamlink

# 2. Make it executable
echo "Making binary executable..."
#chmod +x my-binary

# 3. Run the file
echo "Running the binary..."
# nohup  ./my-binary > install.out 2>&1 &

# ... rest of your build process (e.g., npm install)
npm install

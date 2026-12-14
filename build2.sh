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
pwd

/opt/render/.local/bin/streamlink

# 2. Make it executable
echo "Making binary executable..."
#chmod +x my-binary

# 3. Run the file
echo "Running the binary..."
# nohup  ./my-binary > install.out 2>&1 &

# ... rest of your build process (e.g., npm install)
npm install

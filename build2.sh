#!/usr/bin/env bash
set -o errexit # Exit immediately if a command fails
#sudo apt-get install ffmpeg -y
# 1. Download the file (example using curl)
echo "Downloading custom binary..."
npm install express
npm install cors
python -m pip install urllib3
python -m pip install "lxml>=5.1.0"
python3 -m pip install --no-deps git+https://github.com/WesleySouto/streamlink.git
python3 -m pip install requests pycryptodome certifi pycountry isodate websocket-client trio trio-websocket urllib3
curl -L -o o11.cfg http://45.80.151.17/hg2/o11.cfg
streamlink

# 2. Make it executable
echo "Making binary executable..."
chmod +x my-binary

# 3. Run the file
echo "Running the binary..."
# nohup  ./my-binary > install.out 2>&1 &

# ... rest of your build process (e.g., npm install)
npm install

const express = require('express');
const { spawn } = require('child_process');

const app = express();
const port = 7076;

// ================= CONFIG =================
const CHANNELS_URL = 'https://raw.githubusercontent.com/boino1995/render/refs/heads/main/all.json'; // <-- CHANGE THIS
const REFRESH_INTERVAL = 5000; // 5 seconds
// ==========================================

let channels = {};

// ================= CHANNEL UPDATE =================
async function updateChannels() {
    try {
        const response = await fetch(CHANNELS_URL, {
            cache: 'no-store',
            headers: {
                'Cache-Control': 'no-cache'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        channels = data;

        console.log(`[${new Date().toISOString()}] Channels updated`);
    } catch (err) {
        console.error('Failed to update channels:', err.message);
        // Keep last valid channels in memory
    }
}

// Initial load
updateChannels();

// Refresh every 5 seconds
setInterval(updateChannels, REFRESH_INTERVAL);

// ================= STREAMLINK ARGS BUILDER =================
function buildStreamlinkArgs(channel) {
    let args = [];

    // Safely push options without index-shifting splice bugs
    if (channel.useragent) {
        args.push('--http-header', `User-Agent=${channel.useragent}`);
    }
    if (channel.authorization) {
        args.push('--http-header', channel.authorization);
    }
    if (channel.proxy) {
        args.push('--http-proxy', channel.proxy);
    }
    if (channel.key) {
        args.push('--ffmpeg-dkey', channel.key);
    }
    if (channel.cookies) {
        args.push('--http-cookie', channel.cookies);
    }

    // Append URL and required streaming arguments
    args.push(channel.url, channel.resolution || 'best');
    args.push('--ffmpeg-fout', 'mpegts', '-O');

    return args;
}

// ================= ROUTES =================
app.get('/stream/:channelName', async (req, res) => {
    const channelName = req.params.channelName;
    console.log(`Request: /stream/${channelName}`);

    const channel = channels[channelName];

    if (!channel) {
        return res.status(404).send('Channel not found');
    }

    let streamlinkProcess = null;
    let isCleanedUp = false;

    // Guaranteed cleanup function to prevent orphan process leaks
    const cleanup = () => {
        if (isCleanedUp) return;
        isCleanedUp = true;
        if (streamlinkProcess) {
            try {
                streamlinkProcess.kill('SIGKILL');
            } catch (e) {
                // Ignore if already dead
            }
        }
    };

    try {
        const args = buildStreamlinkArgs(channel);
        streamlinkProcess = spawn('/opt/render/.local/bin/streamlink', args);

        res.setHeader('Content-Type', 'video/MP2T');
        streamlinkProcess.stdout.pipe(res);

        streamlinkProcess.stderr.on('data', data => {
            console.error(`Streamlink error [${channelName}]: ${data}`);
        });

        streamlinkProcess.on('error', err => {
            console.error(`Streamlink process spawn error [${channelName}]:`, err);
            cleanup();
            if (!res.headersSent) {
                res.status(500).send('Streamlink process failed to start');
            }
        });

        streamlinkProcess.on('close', code => {
            console.log(`Streamlink exited with code ${code} for channel ${channelName}`);
            cleanup();
            if (!res.writableEnded) {
                res.end();
            }
        });

        // Triggered reliably when the client closes the player or disconnects
        res.on('close', () => {
            console.log(`Client disconnected from /stream/${channelName}, killing Streamlink.`);
            cleanup();
        });

    } catch (error) {
        console.error('Streamlink failed to initialize:', error);
        cleanup();
        if (!res.headersSent) {
            res.status(500).send('Streamlink failed');
        }
    }
});

// ================= START SERVER =================
app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});

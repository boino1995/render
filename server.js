import http from 'node:http';

const PORT = Number(process.env.PORT) || 8066;
const HOST = '0.0.0.0';
const CONNECT_TIMEOUT_MS = 5000;
const FETCH_TIMEOUT_MS = 15000;
const REDIRECT_DIRECTLY_TO_STREAM = true; // true = 302 redirect (best for Render bandwidth + FFmpeg/VLC)

const CATALOG_BASE_URL = 'https://geil.to/live/catalog/live/channels.json';
const RESOLVE_BASE_URL = 'https://geil.to/live/resolve';

// Browser-like headers so Cloudflare / CDN in front of geil.to does not 403 us.
const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9',
  'Referer': 'https://geil.to/',
  'Origin': 'https://geil.to',
  'Cache-Control': 'no-cache',
  'Pragma': 'no-cache'
};

const DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>IPTV Playlist Dashboard</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 20px; }
        .container { max-width: 960px; margin: 0 auto; background: #1e293b; padding: 24px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.5); }
        h1 { margin-top: 0; color: #38bdf8; font-size: 1.5rem; display: flex; justify-content: space-between; align-items: center; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
        .form-group { margin-bottom: 12px; }
        label { display: block; margin-bottom: 6px; font-size: 0.85rem; color: #94a3b8; }
        input, select { width: 100%; padding: 10px; box-sizing: border-box; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 6px; font-size: 0.95rem; }
        .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
        button { background: #0ea5e9; color: white; border: none; padding: 10px 16px; font-size: 0.95rem; border-radius: 6px; cursor: pointer; font-weight: 600; transition: opacity 0.2s; }
        button:hover { opacity: 0.9; }
        .btn-green { background: #10b981; }
        .btn-amber { background: #f59e0b; color: #0f172a; }
        .btn-purple { background: #8b5cf6; }
        .filter-bar { display: flex; gap: 12px; margin-top: 16px; padding-top: 16px; border-top: 1px solid #334155; }
        .stats { margin: 12px 0; font-size: 0.9rem; color: #cbd5e1; display: flex; justify-content: space-between; }
        .channel-list { max-height: 450px; overflow-y: auto; border: 1px solid #334155; border-radius: 6px; background: #0f172a; padding: 8px; }
        .channel-item { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-bottom: 1px solid #1e293b; font-size: 0.9rem; }
        .channel-item:hover { background: #1e293b; }
        .channel-left { display: flex; align-items: center; gap: 10px; }
        .channel-left input { width: auto; margin: 0; }
        .badge { background: #334155; color: #38bdf8; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; margin-left: 8px; }
        .fav-btn { background: none; border: none; font-size: 1.2rem; cursor: pointer; padding: 0 6px; color: #475569; }
        .fav-btn.active { color: #facc15; }
        .url-box { margin-top: 14px; padding: 10px 12px; background: #0f172a; border: 1px solid #334155; border-radius: 6px; font-size: 0.85rem; color: #38bdf8; word-break: break-all; }
    </style>
</head>
<body>
    <div class="container">
        <h1>
            <span>IPTV Playlist Dashboard</span>
            <span id="favCounter" style="font-size: 0.9rem; color: #facc15;">? 0 Favorites</span>
        </h1>

        <div class="grid">
            <div class="form-group">
                <label>Proxy Username:</label>
                <input type="text" id="proxyUser" value="admin" placeholder="Username" oninput="updateDirectUrl()">
            </div>
            <div class="form-group">
                <label>Proxy Password:</label>
                <input type="text" id="proxyPass" value="secret" placeholder="Password" oninput="updateDirectUrl()">
            </div>
        </div>

        <div class="grid">
            <div class="form-group">
                <label>Search Keyword (e.g. sport, news, uhd, arabic):</label>
                <input type="text" id="searchQuery" value="sport" placeholder="Enter keyword..." oninput="updateDirectUrl()">
            </div>
            <div class="form-group">
                <label>Download Filename:</label>
                <input type="text" id="playlistFilename" value="playlist.m3u" placeholder="e.g. my_channels.m3u">
            </div>
        </div>

        <div class="actions">
            <button onclick="fetchAllChannels()">Fetch Catalog (Cursor Loop)</button>
            <button class="btn-green" onclick="generateM3U(false)">Download Selected M3U</button>
            <button class="btn-amber" onclick="generateM3U(true)">Download Favorites M3U</button>
            <button class="btn-purple" onclick="toggleFavoritesView()" id="viewFavBtn">Show Favorites Only</button>
        </div>

        <div class="url-box" id="directPlaylistUrl"></div>

        <div class="filter-bar">
            <div style="flex: 1;">
                <label>Filter by Category / Tag:</label>
                <select id="tagFilter" onchange="applyFilters(); updateDirectUrl();">
                    <option value="ALL">All Categories / Tags</option>
                </select>
            </div>
            <div style="flex: 1;">
                <label>Instant Local Filter (Name):</label>
                <input type="text" id="localFilter" onkeyup="applyFilters()" placeholder="Type to filter loaded list...">
            </div>
        </div>

        <div class="stats">
            <span id="statsText">Loaded: 0 channels</span>
            <span id="visibleText">Showing: 0</span>
        </div>

        <div class="channel-list" id="channelList">
            <div style="color: #64748b; text-align: center; padding: 20px;">Click "Fetch Catalog" to load channels.</div>
        </div>
    </div>

    <script>
        let allChannels = [];
        let filteredChannels = [];
        let showingFavoritesOnly = false;
        let favorites = JSON.parse(localStorage.getItem('iptv_favorites') || '{}');
        updateFavCounter();
        updateDirectUrl();

        function updateDirectUrl() {
            const user = encodeURIComponent(document.getElementById('proxyUser').value.trim() || 'admin');
            const pass = encodeURIComponent(document.getElementById('proxyPass').value.trim() || 'secret');
            const search = encodeURIComponent(document.getElementById('searchQuery').value.trim());
            const tag = encodeURIComponent(document.getElementById('tagFilter').value || 'ALL');
            const directUrl = \`\${window.location.origin}/playlist.m3u?user=\${user}&pass=\${pass}&search=\${search}&tag=\${tag}\`;
            document.getElementById('directPlaylistUrl').innerText = \`Direct M3U URL (VLC / TiviMate): \${directUrl}\`;
        }

        async function fetchAllChannels() {
            const query = document.getElementById('searchQuery').value.trim();
            const listContainer = document.getElementById('channelList');
            const statsText = document.getElementById('statsText');

            showingFavoritesOnly = false;
            document.getElementById('viewFavBtn').innerText = 'Show Favorites Only';
            listContainer.innerHTML = '<div style="text-align: center; padding: 20px; color: #38bdf8;">Fetching pages via cursor pagination...</div>';
            allChannels = [];

            let cursor = 0;
            let hasMore = true;
            let pageCount = 0;

            try {
                while (hasMore && pageCount < 20) {
                    const res = await fetch(\`/catalog?search=\${encodeURIComponent(query)}&cursor=\${cursor}\`);
                    const data = await res.json();
                    if (!res.ok) {
                        throw new Error(data.error || \`Catalog request failed (\${res.status})\`);
                    }
                    const items = data.items || [];

                    if (items.length === 0) {
                        hasMore = false;
                    } else {
                        allChannels.push(...items);
                        cursor += 300;
                        pageCount++;
                        statsText.innerText = \`Fetched \${allChannels.length} channels (Page \${pageCount})...\`;
                    }

                    if (items.length < 300) hasMore = false;
                }

                populateTagDropdown();
                applyFilters();
            } catch (err) {
                alert(\`Error fetching channels: \${err.message}\`);
                listContainer.innerHTML = \`<div style="color: #ef4444; text-align: center; padding: 20px;">Failed to fetch channels: \${err.message}</div>\`;
            }
        }

        function populateTagDropdown() {
            const tagSet = new Set();
            allChannels.forEach(ch => {
                if (Array.isArray(ch.tags)) ch.tags.forEach(t => tagSet.add(t));
            });

            const select = document.getElementById('tagFilter');
            select.innerHTML = '<option value="ALL">All Categories / Tags</option>';
            Array.from(tagSet).sort().forEach(tag => {
                const opt = document.createElement('option');
                opt.value = tag;
                opt.innerText = tag;
                select.appendChild(opt);
            });
            updateDirectUrl();
        }

        function toggleFavoritesView() {
            showingFavoritesOnly = !showingFavoritesOnly;
            document.getElementById('viewFavBtn').innerText = showingFavoritesOnly ? 'Show Fetched Catalog' : 'Show Favorites Only';
            applyFilters();
        }

        function applyFilters() {
            const selectedTag = document.getElementById('tagFilter').value;
            const nameQuery = document.getElementById('localFilter').value.toLowerCase().trim();
            const sourceList = showingFavoritesOnly ? Object.values(favorites) : allChannels;

            filteredChannels = sourceList.filter(ch => {
                const matchesTag = selectedTag === 'ALL' || (Array.isArray(ch.tags) && ch.tags.includes(selectedTag));
                const matchesName = !nameQuery || (ch.name && ch.name.toLowerCase().includes(nameQuery));
                return matchesTag && matchesName;
            });

            renderChannels();
        }

        function renderChannels() {
            const listContainer = document.getElementById('channelList');
            document.getElementById('statsText').innerText = showingFavoritesOnly ? 'Viewing Saved Favorites' : \`Total Loaded: \${allChannels.length} channels\`;
            document.getElementById('visibleText').innerText = \`Showing: \${filteredChannels.length}\`;

            if (filteredChannels.length === 0) {
                listContainer.innerHTML = '<div style="color: #64748b; text-align: center; padding: 20px;">No channels match your current filter.</div>';
                return;
            }

            let html = \`<div class="channel-item" style="border-bottom: 2px solid #334155; font-weight: bold;"><div class="channel-left"><input type="checkbox" id="selectAll" checked onclick="toggleSelectAll(this)"><span>Select / Deselect Visible (\${filteredChannels.length})</span></div><span>Favorite</span></div>\`;

            filteredChannels.forEach((ch, idx) => {
                const tagLabel = (ch.tags && ch.tags.length > 0) ? ch.tags[0] : 'Uncategorized';
                const isFav = !!favorites[ch.id];
                html += \`
                    <div class="channel-item">
                        <div class="channel-left">
                            <input type="checkbox" class="ch-checkbox" value="\${idx}" checked>
                            <span>\${ch.name}</span>
                            <span class="badge">\${tagLabel}</span>
                        </div>
                        <button class="fav-btn \${isFav ? 'active' : ''}" onclick="toggleFavorite('\${ch.id}', \${idx})">?</button>
                    </div>\`;
            });

            listContainer.innerHTML = html;
        }

        function toggleFavorite(channelId, filteredIdx) {
            if (favorites[channelId]) delete favorites[channelId];
            else favorites[channelId] = filteredChannels[filteredIdx];
            localStorage.setItem('iptv_favorites', JSON.stringify(favorites));
            updateFavCounter();
            applyFilters();
        }

        function updateFavCounter() {
            document.getElementById('favCounter').innerText = \`? \${Object.keys(favorites).length} Favorites\`;
        }

        function toggleSelectAll(master) {
            document.querySelectorAll('.ch-checkbox').forEach(cb => cb.checked = master.checked);
        }

        function generateM3U(favoritesOnly) {
            const user = document.getElementById('proxyUser').value.trim() || 'admin';
            const pass = document.getElementById('proxyPass').value.trim() || 'secret';
            let rawName = document.getElementById('playlistFilename').value.trim() || (favoritesOnly ? 'favorites.m3u' : 'playlist.m3u');
            if (!rawName.toLowerCase().endsWith('.m3u')) {
                rawName += '.m3u';
            }

            let channelsToExport = favoritesOnly
                ? Object.values(favorites)
                : Array.from(document.querySelectorAll('.ch-checkbox:checked')).map(cb => filteredChannels[parseInt(cb.value, 10)]);

            if (channelsToExport.length === 0) return alert('No channels selected.');

            let m3uContent = '#EXTM3U\\n';
            const workerOrigin = window.location.origin;

            channelsToExport.forEach(ch => {
                const groupTitle = (ch.tags && ch.tags.length > 0) ? ch.tags[0] : 'General';
                const tvgId = (ch.ids && ch.ids.tvg) ? ch.ids.tvg : '';
                const logo = (ch.images && ch.images.logo) ? \`https://geil.to\${ch.images.logo}\` : '';

                m3uContent += \`#EXTINF:-1 tvg-id="\${tvgId}" tvg-logo="\${logo}" group-title="\${groupTitle}",\${ch.name}\\n\`;
                m3uContent += \`\${workerOrigin}/\${user}/\${pass}/\${ch.id}\\n\`;
            });

            const blob = new Blob([m3uContent], { type: 'audio/x-mpegurl' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = rawName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    </script>
</body>
</html>`;

function getOrigin(req) {
  const proto = req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http');
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function fetchWithTimeout(targetUrl, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(targetUrl, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Safely collect all Set-Cookie headers from a fetch Response.
// Node's undici exposes getSetCookie() (plural) when available.
function collectCookies(res) {
  if (typeof res.headers.getSetCookie === 'function') {
    const list = res.headers.getSetCookie();
    if (Array.isArray(list) && list.length > 0) {
      return list.map(c => c.split(';')[0]).join('; ');
    }
  }
  const single = res.headers.get('set-cookie') || '';
  return single ? single.split(';')[0] : '';
}

async function fetchCatalogPage(searchQuery, cursor) {
  const qs = new URLSearchParams({
    region: 'US',
    language: 'en',
    search: searchQuery,
    cursor: String(cursor)
  });
  const res = await fetchWithTimeout(`${CATALOG_BASE_URL}?${qs}`, { headers: BROWSER_HEADERS });
  if (!res.ok) {
    throw new Error(`[catalog] Upstream returned HTTP ${res.status}`);
  }
  return await res.json();
}

async function fetchAllCatalogPages(searchQuery) {
  const channels = [];
  let cursor = 0;
  let hasMore = true;
  let pageCount = 0;

  while (hasMore && pageCount < 20) {
    const data = await fetchCatalogPage(searchQuery, cursor);
    const items = Array.isArray(data.items) ? data.items : [];
    if (items.length === 0) {
      hasMore = false;
    } else {
      channels.push(...items);
      cursor += 300;
      pageCount++;
    }
    if (items.length < 300) hasMore = false;
  }
  return channels;
}

function buildM3U(channels, origin, user, pass) {
  let m3u = '#EXTM3U\n';
  for (const ch of channels) {
    const groupTitle = Array.isArray(ch.tags) && ch.tags.length > 0 ? ch.tags[0] : 'General';
    const tvgId = ch.ids?.tvg || '';
    const logo = ch.images?.logo ? `https://geil.to${ch.images.logo}` : '';
    m3u += `#EXTINF:-1 tvg-id="${tvgId}" tvg-logo="${logo}" group-title="${groupTitle}",${ch.name}\n`;
    m3u += `${origin}/${encodeURIComponent(user)}/${encodeURIComponent(pass)}/${encodeURIComponent(ch.id)}\n`;
  }
  return m3u;
}

async function resolveStreamTarget(channelId) {
  const playUrl = `https://geil.to/live/play/${encodeURIComponent(channelId)}`;
  const qs = new URLSearchParams({
    region: 'US',
    language: 'en',
    url: playUrl
  });
  const res = await fetchWithTimeout(`${RESOLVE_BASE_URL}?${qs}`, { headers: BROWSER_HEADERS });
  if (!res.ok) {
    return { errorStatus: res.status, errorMsg: `[resolve] Resolver API failed: ${res.status}` };
  }
  const data = await res.json();
  if (!data?.url) {
    return { errorStatus: 404, errorMsg: '[resolve] Stream URL not found in API response.' };
  }
  const cookieHeader = collectCookies(res);
  return { url: data.url, cookie: cookieHeader };
}

function absolutizeSegmentUrl(playlistUrl, segmentRef) {
  if (/^https?:\/\//i.test(segmentRef)) return segmentRef;
  return new URL(segmentRef, playlistUrl).toString();
}

const server = http.createServer(async (req, res) => {
  const origin = getOrigin(req);
  const url = new URL(req.url || '/', origin);
  const pathParts = url.pathname.split('/').filter(Boolean);

  // 1. Health check endpoint for Render
  if (pathParts.length === 1 && pathParts[0] === 'health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  // 2. Dashboard HTML at /
  if (pathParts.length === 0) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
    res.end(DASHBOARD_HTML);
    return;
  }

  // 3. Direct M3U Playlist Endpoint (/playlist.m3u)
  if (pathParts.length === 1 && pathParts[0] === 'playlist.m3u') {
    const user = url.searchParams.get('user') || 'admin';
    const pass = url.searchParams.get('pass') || 'secret';
    const searchQuery = url.searchParams.get('search') || '';
    const tagFilter = url.searchParams.get('tag') || 'ALL';

    try {
      let channels = await fetchAllCatalogPages(searchQuery);
      if (tagFilter && tagFilter !== 'ALL') {
        channels = channels.filter(ch => Array.isArray(ch.tags) && ch.tags.includes(tagFilter));
      }
      const m3uContent = buildM3U(channels, origin, user, pass);
      res.writeHead(200, {
        'Content-Type': 'audio/x-mpegurl; charset=UTF-8',
        'Content-Disposition': 'inline; filename="playlist.m3u"',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(m3uContent);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=UTF-8' });
      res.end(`Playlist Error: ${err.message}`);
    }
    return;
  }

  // 4. Catalog API Proxy (/catalog)
  if (pathParts[0] === 'catalog') {
    const searchQuery = url.searchParams.get('search') || '';
    const cursor = url.searchParams.get('cursor') || '0';
    try {
      const catData = await fetchCatalogPage(searchQuery, cursor);
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify(catData));
    } catch (err) {
      res.writeHead(500, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 5. JSON Resolve Helper (/resolve/:channelId)
  if (pathParts.length === 2 && pathParts[0] === 'resolve') {
    try {
      const resolved = await resolveStreamTarget(pathParts[1]);
      if (resolved.errorStatus) {
        res.writeHead(resolved.errorStatus, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: resolved.errorMsg }));
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify(resolved));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 6. Stream Route: /user/pass/channelId (302 Redirect or Direct-Segment M3U8)
  if (pathParts.length === 3) {
    const [, , channelId] = pathParts;
    const wantJson = url.searchParams.get('format') === 'json';
    const wantText = url.searchParams.get('text') === '1';

    try {
      const resolved = await resolveStreamTarget(channelId);
      if (resolved.errorStatus) {
        res.writeHead(resolved.errorStatus, { 'Content-Type': 'text/plain; charset=UTF-8' });
        res.end(resolved.errorMsg);
        return;
      }

      if (wantJson) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(resolved));
        return;
      }

      if (wantText) {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=UTF-8', 'Access-Control-Allow-Origin': '*' });
        res.end(resolved.url);
        return;
      }

      if (REDIRECT_DIRECTLY_TO_STREAM) {
        res.writeHead(302, {
          'Location': resolved.url,
          'Access-Control-Allow-Origin': '*'
        });
        res.end();
        return;
      }

      const headers = { ...BROWSER_HEADERS };
      if (resolved.cookie) headers['Cookie'] = resolved.cookie;

      const m3u8Res = await fetchWithTimeout(resolved.url, { headers });
      if (!m3u8Res.ok) {
        res.writeHead(m3u8Res.status, { 'Content-Type': 'text/plain; charset=UTF-8' });
        res.end(`[m3u8] Upstream CDN blocked fetch: ${m3u8Res.status}`);
        return;
      }

      const text = await m3u8Res.text();
      const rewritten = text.split('\n').map(line => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
          return absolutizeSegmentUrl(resolved.url, trimmed);
        }
        return line;
      }).join('\n');

      res.writeHead(200, {
        'Content-Type': 'application/vnd.apple.mpegurl',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(rewritten);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=UTF-8' });
      res.end(`Proxy Error: ${err.message}`);
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=UTF-8' });
  res.end('Not found');
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});

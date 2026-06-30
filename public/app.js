const pathParts = window.location.pathname.split('/').filter(Boolean);
const slug = pathParts[1];
const token = new URLSearchParams(window.location.search).get('token') || '';
const controls = ['q', 'generator', 'model', 'sampler', 'dimensions', 'lora', 'date']
  .reduce((acc, id) => ({ ...acc, [id]: document.getElementById(id) }), {});
const grid = document.getElementById('grid');
const resultCount = document.getElementById('resultCount');
const galleryMeta = document.getElementById('galleryMeta');
const detail = document.getElementById('detail');
const detailBody = document.getElementById('detailBody');

let debounceTimer = null;

document.getElementById('closeDetail').addEventListener('click', () => detail.close());
document.getElementById('clearFilters').addEventListener('click', () => {
  for (const control of Object.values(controls)) control.value = '';
  loadGallery();
});

for (const control of Object.values(controls)) {
  control.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(loadGallery, 180);
  });
}

await loadFacets();
await loadGallery();

async function loadFacets() {
  const facets = await fetchJson(`/api/g/${slug}/facets?token=${encodeURIComponent(token)}`);
  fillSelect(controls.generator, facets.generators);
  fillSelect(controls.model, facets.models);
  fillSelect(controls.sampler, facets.samplers);
  fillSelect(controls.dimensions, facets.dimensions);
}

async function loadGallery() {
  const params = new URLSearchParams({ token });
  for (const [key, control] of Object.entries(controls)) {
    if (control.value) params.set(key, control.value);
  }

  const data = await fetchJson(`/api/g/${slug}?${params.toString()}`);
  galleryMeta.textContent = [data.gallery.guildName, data.gallery.channelName ? `#${data.gallery.channelName}` : null]
    .filter(Boolean)
    .join(' / ');
  resultCount.textContent = `${data.assets.length} image${data.assets.length === 1 ? '' : 's'}`;
  grid.replaceChildren(...data.assets.map(renderCard));
}

function renderCard(asset) {
  const button = document.createElement('button');
  button.className = 'card';
  button.type = 'button';
  button.addEventListener('click', () => openDetail(asset.id));

  const img = document.createElement('img');
  img.className = 'thumb';
  img.loading = 'lazy';
  img.src = asset.thumbnailUrl;
  img.alt = asset.filename;

  const text = document.createElement('div');
  text.className = 'cardText';
  text.innerHTML = `
    <div class="name">${escapeHtml(asset.filename)}</div>
    <div class="meta">${escapeHtml(asset.model || asset.generator || asset.authorName || 'No metadata')}</div>
  `;

  button.append(img, text);
  return button;
}

async function openDetail(assetId) {
  const asset = await fetchJson(`/api/g/${slug}/assets/${assetId}?token=${encodeURIComponent(token)}`);
  const params = [
    ['Author', asset.authorName],
    ['Date', asset.messageCreatedAt ? new Date(asset.messageCreatedAt).toLocaleString() : null],
    ['Generator', asset.generator],
    ['Model', asset.model],
    ['LoRAs', asset.loras?.join(', ')],
    ['Seed', asset.seed],
    ['Steps', asset.steps],
    ['CFG', asset.cfgScale],
    ['Sampler', asset.sampler],
    ['Scheduler', asset.scheduler],
    ['Dimensions', asset.dimensions],
  ];

  detailBody.innerHTML = `
    <div class="detailLayout">
      <img class="detailImage" src="${asset.imageUrl}" alt="${escapeHtml(asset.filename)}" />
      <section class="detailPanel">
        <h2>${escapeHtml(asset.filename)}</h2>
        ${asset.discordMessageUrl ? `<p><a href="${asset.discordMessageUrl}" target="_blank" rel="noreferrer">Open Discord message</a></p>` : ''}
        ${params.map(([label, value]) => value ? `<div class="kv"><span>${label}</span><span>${escapeHtml(String(value))}</span></div>` : '').join('')}
        ${asset.prompt ? `<h3>Prompt</h3><pre>${escapeHtml(asset.prompt)}</pre>` : ''}
        ${asset.negativePrompt ? `<h3>Negative</h3><pre>${escapeHtml(asset.negativePrompt)}</pre>` : ''}
        <h3>Raw Metadata</h3>
        <pre>${escapeHtml(JSON.stringify(asset.rawMetadata || asset.normalizedMetadata || {}, null, 2))}</pre>
      </section>
    </div>
  `;
  detail.showModal();
}

function fillSelect(select, rows = []) {
  const current = select.value;
  select.replaceChildren(new Option('Any', ''));
  for (const row of rows) {
    select.append(new Option(`${row.value} (${row.count})`, row.value));
  }
  select.value = current;
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return await response.json();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

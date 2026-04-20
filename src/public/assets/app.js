const $ = (id) => document.getElementById(id);

const f = $('f');
const btn = $('btn');
const out = $('out');
const err = $('err');
const shortUrl = $('shortUrl');
const slugOut = $('slugOut');
const copyBtn = $('copy');
const openBtn = $('open');
const refreshBtn = $('refresh');
const meta = $('meta');
const tbody = $('tbody');
const listErr = $('listErr');

function setBusy(b) {
  btn.disabled = b;
  btn.textContent = b ? '생성 중...' : '단축 URL 만들기';
}

function showError(message) {
  err.textContent = message;
  err.style.display = 'block';
  out.className = 'out';
  out.style.display = 'none';
}

function showOk(data) {
  err.style.display = 'none';
  out.className = 'out ok';
  out.style.display = 'block';
  shortUrl.textContent = data.shortUrl;
  shortUrl.href = data.shortUrl;
  slugOut.textContent = 'slug: ' + data.slug;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function refreshList() {
  if (!tbody) return;
  if (listErr) listErr.style.display = 'none';
  if (meta) meta.textContent = '불러오는 중...';

  try {
    const r = await fetch('/api/links?limit=50&offset=0');
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = data?.error ? String(data.error) : '목록 로딩 실패';
      if (listErr) {
        listErr.textContent = msg;
        listErr.style.display = 'block';
      }
      if (meta) meta.textContent = '';
      return;
    }

    const items = Array.isArray(data.items) ? data.items : [];
    if (meta) meta.textContent = `총 ${data.total ?? items.length}개 (최근 ${items.length}개 표시)`;

    tbody.innerHTML = items
      .map((it) => {
        const slug = escapeHtml(it.slug);
        const short = escapeHtml(it.shortUrl);
        const target = escapeHtml(it.url);
        const clicks = escapeHtml(it.clickCount ?? 0);
        const created = escapeHtml(it.createdAt ?? '');
        return `
          <tr>
            <td class="mono" style="padding:10px 12px; border-bottom: 1px solid rgba(127,127,127,.15);">${slug}</td>
            <td class="mono" style="padding:10px 12px; border-bottom: 1px solid rgba(127,127,127,.15);"><a href="${short}" target="_blank" rel="noreferrer">${short}</a></td>
            <td class="mono" style="padding:10px 12px; border-bottom: 1px solid rgba(127,127,127,.15);"><a href="${target}" target="_blank" rel="noreferrer">${target}</a></td>
            <td style="padding:10px 12px; border-bottom: 1px solid rgba(127,127,127,.15);">${clicks}</td>
            <td class="mono" style="padding:10px 12px; border-bottom: 1px solid rgba(127,127,127,.15);">${created}</td>
          </tr>
        `;
      })
      .join('');
  } catch {
    if (listErr) {
      listErr.textContent = '목록 네트워크 오류';
      listErr.style.display = 'block';
    }
    if (meta) meta.textContent = '';
  }
}

f.addEventListener('submit', async (e) => {
  e.preventDefault();
  setBusy(true);
  try {
    const payload = {
      url: $('url').value.trim(),
      slug: $('slug').value.trim() || undefined,
      expiresAt: $('expiresAt').value.trim() || undefined
    };
    const r = await fetch('/api/links', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = data?.error ? String(data.error) : '요청 실패';
      return showError(msg);
    }
    showOk(data);
    refreshList();
  } catch {
    showError('네트워크 오류');
  } finally {
    setBusy(false);
  }
});

copyBtn.addEventListener('click', async () => {
  const text = shortUrl.textContent || '';
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    copyBtn.textContent = '복사됨';
    setTimeout(() => (copyBtn.textContent = '복사'), 900);
  } catch {
    showError('클립보드 복사 실패');
  }
});

openBtn.addEventListener('click', () => {
  const href = shortUrl.href;
  if (href && href !== '#') window.open(href, '_blank', 'noreferrer');
});

if (refreshBtn) refreshBtn.addEventListener('click', refreshList);
refreshList();


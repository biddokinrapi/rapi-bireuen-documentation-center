const KEY = 'rapiBireuenPostsV3';
const PUBLISHER = 'Biddokin (JZ01AQI)';

const $ = id => document.getElementById(id);

function getPosts() {
    try {
        return JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch {
        return [];
    }
}

function esc(s = '') {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

function dval(s = '') {
    const d = new Date((s || '') + 'T00:00:00');
    return isNaN(d) ? new Date(0) : d;
}

function fullDate(s = '') {
    return dval(s).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

const all = getPosts();

const years = [
    ...new Set(
        all.map(p => (p.date || '').slice(0, 4)).filter(Boolean)
    )
].sort().reverse();

years.forEach(y => {
    $('yearFilter').insertAdjacentHTML(
        'beforeend',
        `<option value="${y}">${y}</option>`
    );
});

function render() {
    const q = $('search').value.toLowerCase().trim();
    const year = $('yearFilter').value;
    const cat = $('categoryFilter').value;

    const list = all
        .filter(p =>
            (!year || (p.date || '').startsWith(year)) &&
            (!cat || p.category === cat) &&
            (!q || [
                p.title,
                p.description,
                p.location,
                p.category
            ].join(' ').toLowerCase().includes(q))
        )
        .sort((a, b) =>
            dval(b.date) - dval(a.date) ||
            (b.createdAt || 0) - (a.createdAt || 0)
        );

    const groups = {};

    list.forEach(p => {
        (groups[p.date || 'Tanggal tidak dicantumkan'] ??= []).push(p);
    });

    $('archiveList').innerHTML = Object.keys(groups).length
        ? Object.keys(groups).map(date => `
            <section class="archive-day">

                <div class="archive-day-title">
                    <h2>${esc(fullDate(date))}</h2>
                    <span>${groups[date].length} foto/kegiatan</span>
                </div>

                <div class="archive-grid">

                    ${groups[date].map(p => `
                        <a
                            class="archive-card"
                            href="detail.html?id=${encodeURIComponent(p.id)}"
                        >

                            <img
                                src="${p.image}"
                                alt="${esc(p.title)}"
                                loading="lazy"
                            >

                            <div class="archive-card-content">

                                <div class="post-meta">
                                    ${esc(p.category || 'Dokumentasi')}
                                    ${p.location ? ' · ' + esc(p.location) : ''}
                                </div>

                                <div class="publisher">
                                    Published by
                                    <strong>${esc(PUBLISHER)}</strong>
                                </div>

                                <h3>${esc(p.title)}</h3>

                                <p>${esc(p.description)}</p>

                            </div>
                        </a>
                    `).join('')}

                </div>
            </section>
        `).join('')
        : `
            <div class="empty-archive">
                Belum ada dokumentasi yang sesuai dengan pencarian.
            </div>
        `;
}

['search', 'yearFilter', 'categoryFilter'].forEach(id => {
    $(id).addEventListener(
        id === 'search' ? 'input' : 'change',
        render
    );
});

$('year').textContent = new Date().getFullYear();

render();

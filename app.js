const KEY = 'rapiBireuenPostsV3';
const PUBLISHER = 'Biddokin (JZ01AQI)';

const postsEl = document.getElementById('posts');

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

function dateValue(s = '') {
    const d = new Date((s || '') + 'T00:00:00');
    return isNaN(d) ? new Date(0) : d;
}

function prettyDate(s = '') {
    const d = dateValue(s);

    return d.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

function render() {
    const list = getPosts().sort((a, b) =>
        dateValue(b.date) - dateValue(a.date) ||
        ((b.createdAt || 0) - (a.createdAt || 0))
    );

    postsEl.innerHTML = list.slice(0, 12).map(p => `
        <a class="photo-card"
           href="detail.html?id=${encodeURIComponent(p.id)}">

            <img
                src="${p.image}"
                alt="${esc(p.title)}"
                loading="lazy"
            >

            <div class="photo-card-content">

                <div class="post-meta">
                    ${esc(prettyDate(p.date))}
                    ·
                    ${esc(p.category || 'Dokumentasi')}
                </div>

                <div class="publisher">
                    Published by
                    <strong>${esc(PUBLISHER)}</strong>
                </div>

                <h3>${esc(p.title)}</h3>

                <p>${esc(p.description)}</p>

                <span class="more">
                    Baca keterangan →
                </span>

            </div>
        </a>
    `).join('');

    document.getElementById('emptyNote').style.display =
        list.length ? 'none' : 'block';
}

document.getElementById('hamb').addEventListener('click', () => {
    document.getElementById('nav').classList.toggle('open');
});

document.getElementById('year').textContent = new Date().getFullYear();

render();

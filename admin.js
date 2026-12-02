/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   ADMIN MANAGEMENT SYSTEM
   Multi Photo Gallery + Individual Captions
   Version: 2.0
   ========================================================= */

const KEY = 'rapiBireuenPostsV3';

const $ = id => document.getElementById(id);

const MAX_PHOTOS = 10;
const MAX_IMAGE_SIZE = 1600;
const JPEG_QUALITY = 0.82;

let posts = readPosts();
let gallery = [];
let isProcessing = false;


/* =========================================================
   1. DATABASE LOCAL
   ========================================================= */

function readPosts() {
    try {
        const data = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

function storePosts() {
    try {
        localStorage.setItem(KEY, JSON.stringify(posts));
        renderPosts();
        return true;
    } catch (error) {
        alert(
            'Penyimpanan gagal.\n\n' +
            'Kemungkinan ruang penyimpanan browser penuh. ' +
            'Kurangi jumlah foto atau ekspor cadangan data terlebih dahulu.'
        );

        return false;
    }
}


/* =========================================================
   2. UTILITAS
   ========================================================= */

function safe(value = '') {
    return String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));
}

function createId() {
    return 'rapi-' + Date.now() + '-' +
        Math.random().toString(36).slice(2, 8);
}

function getPhotos(post) {
    if (Array.isArray(post.photos) && post.photos.length) {
        return post.photos;
    }

    // Kompatibilitas dengan dokumentasi versi lama.
    if (post.image) {
        return [{
            id: createId(),
            image: post.image,
            caption: ''
        }];
    }

    return [];
}

function getCover(post) {
    const photos = getPhotos(post);

    if (!photos.length) return '';

    const index = Number.isInteger(post.coverIndex)
        ? post.coverIndex
        : 0;

    return photos[index]?.image || photos[0].image;
}


/* =========================================================
   3. KOMPRESI FOTO
   ========================================================= */

function compressImage(file) {
    return new Promise((resolve, reject) => {
        if (!file.type.startsWith('image/')) {
            reject(new Error('File bukan gambar.'));
            return;
        }

        const reader = new FileReader();

        reader.onerror = () => reject(
            new Error('Gagal membaca foto.')
        );

        reader.onload = () => {
            const img = new Image();

            img.onerror = () => reject(
                new Error('Foto tidak dapat dibuka.')
            );

            img.onload = () => {
                let width = img.width;
                let height = img.height;

                const scale = Math.min(
                    1,
                    MAX_IMAGE_SIZE / Math.max(width, height)
                );

                width = Math.round(width * scale);
                height = Math.round(height * scale);

                const canvas = document.createElement('canvas');

                canvas.width = width;
                canvas.height = height;

                const context = canvas.getContext('2d');

                context.drawImage(img, 0, 0, width, height);

                const result = canvas.toDataURL(
                    'image/jpeg',
                    JPEG_QUALITY
                );

                resolve(result);
            };

            img.src = reader.result;
        };

        reader.readAsDataURL(file);
    });
}


/* =========================================================
   4. TAMBAH FOTO
   ========================================================= */

async function addPhotos(files) {
    const selected = Array.from(files || []);

    if (!selected.length) return;

    if (gallery.length + selected.length > MAX_PHOTOS) {
        alert(
            'Maksimal ' + MAX_PHOTOS +
            ' foto untuk satu dokumentasi.'
        );

        return;
    }

    if (isProcessing) return;

    isProcessing = true;

    const status = $('status');

    if (status) {
        status.textContent = 'Sedang memproses foto...';
    }

    try {
        for (const file of selected) {
            const image = await compressImage(file);

            gallery.push({
                id: createId(),
                image,
                caption: ''
            });
        }

        renderGallery();

        if (status) {
            status.textContent =
                selected.length + ' foto berhasil ditambahkan.';
        }

    } catch (error) {
        alert(error.message || 'Gagal memproses foto.');
    } finally {
        isProcessing = false;

        $('galleryFiles').value = '';
    }
}


/* =========================================================
   5. TAMPILAN GALERI ADMIN
   ========================================================= */

function renderGallery() {
    const container = $('galleryPreview');

    if (!container) return;

    $('photoCount').textContent =
        gallery.length + ' / ' + MAX_PHOTOS + ' foto';

    if (!gallery.length) {
        container.innerHTML = `
            <div style="
                padding:20px;
                text-align:center;
                color:#78847c;
                background:#f6f8f6;
                border:1px dashed #ccd8cf;
                border-radius:10px;
                font-size:12px;
            ">
                Belum ada foto dipilih.
                <br>
                Silakan unggah foto dokumentasi kegiatan.
            </div>
        `;

        return;
    }

    container.innerHTML = gallery.map((photo, index) => `
        <div class="photo-item" data-index="${index}">

            <img
                src="${photo.image}"
                alt="Foto dokumentasi ${index + 1}"
                style="
                    width:100%;
                    max-height:220px;
                    object-fit:cover;
                    border-radius:9px;
                "
            >

            <div class="photo-controls">

                <label class="cover-label">
                    <input
                        type="radio"
                        name="coverPhoto"
                        value="${index}"
                        ${getCurrentCoverIndex() === index ? 'checked' : ''}
                        data-cover="${index}"
                    >
                    Jadikan Foto Sampul
                </label>

                <div class="photo-actions">
                    <button
                        type="button"
                        class="subtle"
                        data-up="${index}"
                        ${index === 0 ? 'disabled' : ''}
                    >
                        ↑
                    </button>

                    <button
                        type="button"
                        class="subtle"
                        data-down="${index}"
                        ${index === gallery.length - 1 ? 'disabled' : ''}
                    >
                        ↓
                    </button>

                    <button
                        type="button"
                        class="subtle danger"
                        data-remove="${index}"
                    >
                        Hapus Foto
                    </button>
                </div>

            </div>

            <div class="field">
                <label>KETERANGAN FOTO ${index + 1}</label>

                <textarea
                    data-caption="${index}"
                    maxlength="400"
                    placeholder="Contoh: Anggota RAPI Bireuen melakukan koordinasi sebelum kegiatan dimulai."
                >${safe(photo.caption || '')}</textarea>
            </div>

        </div>
    `).join('');

    bindGalleryEvents();
}

function getCurrentCoverIndex() {
    const selected = gallery.findIndex(photo => photo.isCover);

    return selected >= 0 ? selected : 0;
}

function bindGalleryEvents() {
    document.querySelectorAll('[data-caption]').forEach(input => {
        input.addEventListener('input', () => {
            const index = Number(input.dataset.caption);

            if (gallery[index]) {
                gallery[index].caption = input.value;
            }
        });
    });

    document.querySelectorAll('[data-cover]').forEach(input => {
        input.addEventListener('change', () => {
            const index = Number(input.dataset.cover);

            gallery.forEach((photo, i) => {
                photo.isCover = i === index;
            });
        });
    });

    document.querySelectorAll('[data-up]').forEach(button => {
        button.addEventListener('click', () => {
            movePhoto(Number(button.dataset.up), -1);
        });
    });

    document.querySelectorAll('[data-down]').forEach(button => {
        button.addEventListener('click', () => {
            movePhoto(Number(button.dataset.down), 1);
        });
    });

    document.querySelectorAll('[data-remove]').forEach(button => {
        button.addEventListener('click', () => {
            removePhoto(Number(button.dataset.remove));
        });
    });
}


/* =========================================================
   6. ATUR URUTAN FOTO
   ========================================================= */

function movePhoto(index, direction) {
    const target = index + direction;

    if (
        target < 0 ||
        target >= gallery.length
    ) return;

    const temp = gallery[index];

    gallery[index] = gallery[target];
    gallery[target] = temp;

    renderGallery();
}

function removePhoto(index) {
    if (!gallery[index]) return;

    if (!confirm('Hapus foto ini dari dokumentasi?')) {
        return;
    }

    gallery.splice(index, 1);

    renderGallery();
}


/* =========================================================
   7. TAMPILKAN DAFTAR DOKUMENTASI
   ========================================================= */

function renderPosts() {
    const container = $('adminList');

    if (!container) return;

    const sorted = posts.slice().sort((a, b) => {
        return Number(b.createdAt || 0) -
            Number(a.createdAt || 0);
    });

    container.innerHTML = sorted.map(post => {
        const cover = getCover(post);
        const count = getPhotos(post).length;

        return `
            <div class="admin-row">

                <img
                    src="${cover}"
                    alt="Foto dokumentasi"
                >

                <div>
                    <b>${safe(post.title)}</b>

                    <small>
                        ${safe(post.category)}
                        · ${safe(post.date)}
                        · ${count} foto
                    </small>
                </div>

                <button
                    class="subtle"
                    data-edit="${safe(post.id)}"
                >
                    Edit
                </button>

                <button
                    class="subtle danger"
                    data-delete="${safe(post.id)}"
                >
                    Hapus
                </button>

            </div>
        `;
    }).join('') || `
        <p style="font-size:12px;color:#68766d">
            Belum ada dokumentasi diterbitkan.
        </p>
    `;

    container.querySelectorAll('[data-edit]').forEach(button => {
        button.onclick = () => editPost(button.dataset.edit);
    });

    container.querySelectorAll('[data-delete]').forEach(button => {
        button.onclick = () => deletePost(button.dataset.delete);
    });
}


/* =========================================================
   8. EDIT DOKUMENTASI
   ========================================================= */

function editPost(id) {
    const post = posts.find(item => item.id === id);

    if (!post) return;

    $('editId').value = post.id;
    $('title').value = post.title || '';
    $('category').value = post.category || 'Organisasi';
    $('date').value = post.date || '';
    $('location').value = post.location || '';
    $('description').value = post.description || '';
    $('people').value = post.people || '';
    $('activity').value = post.activity || '';

    const oldPhotos = getPhotos(post);

    const coverIndex = Number.isInteger(post.coverIndex)
        ? post.coverIndex
        : 0;

    gallery = oldPhotos.map((photo, index) => ({
        id: photo.id || createId(),
        image: photo.image,
        caption: photo.caption || '',
        isCover: index === coverIndex
    }));

    if (gallery.length && !gallery.some(photo => photo.isCover)) {
        gallery[0].isCover = true;
    }

    renderGallery();

    $('formTitle').textContent = 'Perbarui Dokumentasi';
    $('saveBtn').textContent = 'Simpan Perubahan';
    $('cancelEdit').hidden = false;

    $('status').textContent = 'Mode edit dokumentasi.';

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}


/* =========================================================
   9. HAPUS DOKUMENTASI
   ========================================================= */

function deletePost(id) {
    if (!confirm('Yakin ingin menghapus dokumentasi ini?')) {
        return;
    }

    posts = posts.filter(post => post.id !== id);

    if (storePosts()) {
        resetForm();
    }
}


/* =========================================================
   10. SIMPAN DOKUMENTASI
   ========================================================= */

$('postForm').addEventListener('submit', event => {
    event.preventDefault();

    if (isProcessing) {
        alert('Tunggu sampai proses foto selesai.');
        return;
    }

    const id = $('editId').value;

    const oldPost = posts.find(post => post.id === id);

    if (!gallery.length) {
        alert('Silakan unggah minimal satu foto dokumentasi.');
        return;
    }

    const coverIndex = Math.max(
        0,
        gallery.findIndex(photo => photo.isCover)
    );

    const photos = gallery.map(photo => ({
        id: photo.id || createId(),
        image: photo.image,
        caption: photo.caption || ''
    }));

    const post = {
        id: id || createId(),

        title: $('title').value.trim(),
        category: $('category').value,
        date: $('date').value,
        location: $('location').value.trim(),

        description: $('description').value.trim(),
        people: $('people').value.trim(),
        activity: $('activity').value.trim(),

        photos: photos,

        coverIndex: coverIndex,

        // Menjaga kompatibilitas halaman lama.
        image: photos[coverIndex].image,

        createdAt: oldPost?.createdAt || Date.now(),
        updatedAt: Date.now()
    };

    if (id) {
        posts = posts.map(item =>
            item.id === id ? post : item
        );
    } else {
        posts.push(post);
    }

    if (storePosts()) {
        resetForm();

        $('status').textContent =
            'Dokumentasi berhasil disimpan di perangkat ini.';

        setTimeout(() => {
            $('status').textContent = '';
        }, 4000);
    }
});


/* =========================================================
   11. RESET FORM
   ========================================================= */

function resetForm() {
    $('postForm').reset();

    $('editId').value = '';

    gallery = [];

    renderGallery();

    $('formTitle').textContent =
        'Terbitkan Dokumentasi Baru';

    $('saveBtn').textContent =
        'Terbitkan Dokumentasi';

    $('cancelEdit').hidden = true;

    $('status').textContent = '';

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

$('cancelEdit').addEventListener('click', resetForm);


/* =========================================================
   12. PILIH FOTO
   ========================================================= */

$('galleryFiles').addEventListener('change', event => {
    addPhotos(event.target.files);
});


/* =========================================================
   13. EKSPOR CADANGAN JSON
   ========================================================= */

$('export').addEventListener('click', () => {
    const blob = new Blob(
        [JSON.stringify(posts, null, 2)],
        { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download =
        'cadangan-dokumentasi-rapi-bireuen.json';

    link.click();

    URL.revokeObjectURL(url);
});


/* =========================================================
   14. IMPOR CADANGAN JSON
   ========================================================= */

$('importFile').addEventListener('change', event => {
    const file = event.target.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
        try {
            const data = JSON.parse(reader.result);

            if (
                !Array.isArray(data) ||
                !data.every(post =>
                    post &&
                    post.title &&
                    (post.image || (
                        Array.isArray(post.photos) &&
                        post.photos.length
                    ))
                )
            ) {
                throw new Error('Format tidak sesuai.');
            }

            if (!confirm(
                'Ganti seluruh dokumentasi saat ini dengan data cadangan?'
            )) {
                return;
            }

            posts = data;

            if (storePosts()) {
                alert('Cadangan dokumentasi berhasil diimpor.');
                resetForm();
            }

        } catch {
            alert('File JSON tidak valid atau rusak.');
        }

        event.target.value = '';
    };

    reader.readAsText(file);
});


/* =========================================================
   15. HAPUS SELURUH DATA
   ========================================================= */

$('clearAll').addEventListener('click', () => {
    if (!confirm(
        'PERINGATAN!\n\n' +
        'Seluruh dokumentasi pada browser ini akan dihapus.\n\n' +
        'Apakah Anda yakin?'
    )) {
        return;
    }

    posts = [];

    if (storePosts()) {
        resetForm();
    }
});


/* =========================================================
   16. INISIALISASI
   ========================================================= */

renderGallery();
renderPosts();

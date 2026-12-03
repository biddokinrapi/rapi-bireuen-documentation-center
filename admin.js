/* =========================================================
   RAPI BIREUEN DOCUMENTATION CENTER
   ADMIN MANAGEMENT SYSTEM
   VERSION 3.0
   CLOUDFLARE D1 API INTEGRATION
   ========================================================= */

const API = "/api";
const TOKEN_KEY = "rapiAdminToken";

const $ = id => document.getElementById(id);

const MAX_PHOTOS = 10;
const MAX_IMAGE_SIZE = 1280;
const MAX_IMAGE_LENGTH = 950000;

const JPEG_QUALITY = 0.68;

let posts = [];
let gallery = [];
let isProcessing = false;
let isLoggedIn = false;


/* =========================================================
   1. API REQUEST
   ========================================================= */

async function apiRequest(path, options = {}) {
    const token = sessionStorage.getItem(TOKEN_KEY);

    const headers = {
        ...(options.headers || {})
    };

    if (options.body) {
        headers["Content-Type"] = "application/json";
    }

    if (token) {
        headers["Authorization"] = "Bearer " + token;
    }

    let response;

    try {
        response = await fetch(API + path, {
            ...options,
            headers
        });
    } catch {
        throw new Error(
            "Tidak dapat terhubung ke server. Periksa koneksi internet."
        );
    }

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("Respons server tidak dapat dibaca.");
    }

    if (!response.ok || result.success === false) {
        if (response.status === 401) {
            logout(false);
        }

        throw new Error(
            result.message || "Permintaan gagal diproses."
        );
    }

    return result;
}


/* =========================================================
   2. AUTHENTICATION
   ========================================================= */

function showLogin() {
    const loginPanel = $("loginPanel");
    const workspace = $("adminWorkspace");

    if (loginPanel) loginPanel.hidden = false;
    if (workspace) workspace.hidden = true;

    isLoggedIn = false;
}


function showWorkspace() {
    const loginPanel = $("loginPanel");
    const workspace = $("adminWorkspace");

    if (loginPanel) loginPanel.hidden = true;
    if (workspace) workspace.hidden = false;

    isLoggedIn = true;
}


async function login(token) {
    if (!token || !token.trim()) {
        throw new Error("Masukkan kunci keamanan admin.");
    }

    const response = await fetch(API + "/admin/login", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            token: token.trim()
        })
    });

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("Respons login tidak valid.");
    }

    if (!response.ok || !result.success) {
        throw new Error(
            result.message || "Login gagal."
        );
    }

    sessionStorage.setItem(
        TOKEN_KEY,
        token.trim()
    );

    await loadPosts();

    showWorkspace();
}


async function validateSession() {
    const token = sessionStorage.getItem(TOKEN_KEY);

    if (!token) {
        showLogin();
        return;
    }

    try {
        await fetch(API + "/admin/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ token })
        }).then(async response => {
            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error("Sesi admin tidak berlaku.");
            }
        });

        await loadPosts();

        showWorkspace();

    } catch {
        sessionStorage.removeItem(TOKEN_KEY);
        showLogin();
    }
}


function logout(showMessage = true) {
    sessionStorage.removeItem(TOKEN_KEY);

    posts = [];
    gallery = [];

    showLogin();

    if (showMessage) {
        alert("Anda telah keluar dari Ruang Admin.");
    }
}


/* =========================================================
   3. UTILITIES
   ========================================================= */

function safe(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}


function createId() {
    return "rapi-" + crypto.randomUUID();
}


function getPhotos(post) {
    if (Array.isArray(post.photos) && post.photos.length) {
        return post.photos;
    }

    if (post.image) {
        return [{
            id: createId(),
            image: post.image,
            caption: ""
        }];
    }

    return [];
}


function getCover(post) {
    const photos = getPhotos(post);

    if (!photos.length) return "";

    const index = Number.isInteger(post.coverIndex)
        ? post.coverIndex
        : 0;

    return photos[index]?.image || photos[0].image;
}


function setStatus(message, isError = false) {
    const status = $("status");

    if (!status) return;

    status.textContent = message;
    status.style.color = isError ? "#b42318" : "#08783f";
}


/* =========================================================
   4. LOAD DOCUMENTATION FROM CLOUDFLARE
   ========================================================= */

async function loadPosts() {
    setStatus("Mengambil dokumentasi dari server...");

    const result = await apiRequest("/posts");

    posts = Array.isArray(result.data)
        ? result.data
        : [];

    renderPosts();

    setStatus(
        posts.length + " dokumentasi berhasil dimuat."
    );
}


/* =========================================================
   5. IMAGE COMPRESSION
   ========================================================= */

function compressImage(file) {
    return new Promise((resolve, reject) => {

        if (!file.type.startsWith("image/")) {
            reject(new Error("File bukan gambar."));
            return;
        }

        const reader = new FileReader();

        reader.onerror = () => {
            reject(new Error("Gagal membaca foto."));
        };

        reader.onload = () => {
            const img = new Image();

            img.onerror = () => {
                reject(new Error("Foto tidak dapat dibuka."));
            };

            img.onload = async () => {
                try {
                    let width = img.width;
                    let height = img.height;

                    const scale = Math.min(
                        1,
                        MAX_IMAGE_SIZE / Math.max(width, height)
                    );

                    width = Math.round(width * scale);
                    height = Math.round(height * scale);

                    let result = "";

                    for (let attempt = 0; attempt < 7; attempt++) {

                        const canvas = document.createElement("canvas");

                        canvas.width = width;
                        canvas.height = height;

                        const context = canvas.getContext("2d");

                        context.drawImage(
                            img,
                            0,
                            0,
                            width,
                            height
                        );

                        const quality = Math.max(
                            0.35,
                            JPEG_QUALITY - attempt * 0.06
                        );

                        result = canvas.toDataURL(
                            "image/jpeg",
                            quality
                        );

                        if (result.length <= MAX_IMAGE_LENGTH) {
                            resolve(result);
                            return;
                        }

                        width = Math.round(width * 0.82);
                        height = Math.round(height * 0.82);
                    }

                    if (result.length > MAX_IMAGE_LENGTH) {
                        throw new Error(
                            "Foto terlalu besar. Gunakan foto dengan resolusi lebih rendah."
                        );
                    }

                    resolve(result);

                } catch (error) {
                    reject(error);
                }
            };

            img.src = reader.result;
        };

        reader.readAsDataURL(file);
    });
}


/* =========================================================
   6. ADD PHOTOS
   ========================================================= */

async function addPhotos(files) {
    const selected = Array.from(files || []);

    if (!selected.length) return;

    if (gallery.length + selected.length > MAX_PHOTOS) {
        alert("Maksimal 10 foto untuk satu dokumentasi.");
        return;
    }

    if (isProcessing) return;

    isProcessing = true;

    setStatus("Sedang memproses foto...");

    try {
        for (const file of selected) {
            const image = await compressImage(file);

            gallery.push({
                id: createId(),
                image,
                caption: "",
                isCover: gallery.length === 0
            });
        }

        renderGallery();

        setStatus(
            selected.length + " foto berhasil diproses."
        );

    } catch (error) {
        alert(error.message);
        setStatus(error.message, true);

    } finally {
        isProcessing = false;

        if ($("galleryFiles")) {
            $("galleryFiles").value = "";
        }
    }
}


/* =========================================================
   7. RENDER PHOTO GALLERY
   ========================================================= */

function renderGallery() {
    const container = $("galleryPreview");

    if (!container) return;

    $("photoCount").textContent =
        gallery.length + " / " + MAX_PHOTOS + " foto";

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
        <div class="photo-item">

            <img
                src="${photo.image}"
                alt="Foto dokumentasi ${index + 1}"
            >

            <div class="photo-controls">

                <label class="cover-label">
                    <input
                        type="radio"
                        name="coverPhoto"
                        value="${index}"
                        ${photo.isCover ? "checked" : ""}
                        data-cover="${index}"
                    >
                    Jadikan Foto Sampul
                </label>

                <div class="photo-actions">

                    <button
                        type="button"
                        class="subtle"
                        data-up="${index}"
                        ${index === 0 ? "disabled" : ""}
                    >↑</button>

                    <button
                        type="button"
                        class="subtle"
                        data-down="${index}"
                        ${index === gallery.length - 1 ? "disabled" : ""}
                    >↓</button>

                    <button
                        type="button"
                        class="subtle danger"
                        data-remove="${index}"
                    >Hapus Foto</button>

                </div>

            </div>

            <div class="field">
                <label>KETERANGAN FOTO ${index + 1}</label>

                <textarea
                    data-caption="${index}"
                    maxlength="400"
                    placeholder="Tuliskan keterangan foto..."
                >${safe(photo.caption || "")}</textarea>
            </div>

        </div>
    `).join("");

    bindGalleryEvents();
}


function bindGalleryEvents() {

    document.querySelectorAll("[data-caption]").forEach(input => {
        input.addEventListener("input", () => {
            const index = Number(input.dataset.caption);

            if (gallery[index]) {
                gallery[index].caption = input.value;
            }
        });
    });

    document.querySelectorAll("[data-cover]").forEach(input => {
        input.addEventListener("change", () => {
            const index = Number(input.dataset.cover);

            gallery.forEach((photo, i) => {
                photo.isCover = i === index;
            });

            renderGallery();
        });
    });

    document.querySelectorAll("[data-up]").forEach(button => {
        button.onclick = () => {
            movePhoto(Number(button.dataset.up), -1);
        };
    });

    document.querySelectorAll("[data-down]").forEach(button => {
        button.onclick = () => {
            movePhoto(Number(button.dataset.down), 1);
        };
    });

    document.querySelectorAll("[data-remove]").forEach(button => {
        button.onclick = () => {
            removePhoto(Number(button.dataset.remove));
        };
    });
}


/* =========================================================
   8. PHOTO ORDER
   ========================================================= */

function movePhoto(index, direction) {
    const target = index + direction;

    if (target < 0 || target >= gallery.length) return;

    const temp = gallery[index];

    gallery[index] = gallery[target];
    gallery[target] = temp;

    renderGallery();
}


function removePhoto(index) {
    if (!gallery[index]) return;

    if (!confirm("Hapus foto ini dari dokumentasi?")) {
        return;
    }

    const removed = gallery.splice(index, 1)[0];

    if (removed.isCover && gallery.length) {
        gallery[0].isCover = true;
    }

    renderGallery();
}


/* =========================================================
   9. RENDER DOCUMENTATION LIST
   ========================================================= */

function renderPosts() {
    const container = $("adminList");

    if (!container) return;

    const sorted = posts.slice().sort((a, b) => {
        return String(b.createdAt || "")
            .localeCompare(String(a.createdAt || ""));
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
    }).join("") || `
        <p style="font-size:12px;color:#68766d">
            Belum ada dokumentasi diterbitkan.
        </p>
    `;

    container.querySelectorAll("[data-edit]").forEach(button => {
        button.onclick = () => editPost(button.dataset.edit);
    });

    container.querySelectorAll("[data-delete]").forEach(button => {
        button.onclick = () => deletePost(button.dataset.delete);
    });
}


/* =========================================================
   10. EDIT DOCUMENTATION
   ========================================================= */

function editPost(id) {
    const post = posts.find(item => item.id === id);

    if (!post) return;

    $("editId").value = post.id;
    $("title").value = post.title || "";
    $("category").value = post.category || "Organisasi";
    $("date").value = post.date || "";
    $("location").value = post.location || "";
    $("description").value = post.description || "";
    $("people").value = post.people || "";
    $("activity").value = post.activity || "";

    const oldPhotos = getPhotos(post);

    const coverIndex = Number.isInteger(post.coverIndex)
        ? post.coverIndex
        : 0;

    gallery = oldPhotos.map((photo, index) => ({
        id: photo.id || createId(),
        image: photo.image,
        caption: photo.caption || "",
        isCover: index === coverIndex
    }));

    renderGallery();

    $("formTitle").textContent = "Perbarui Dokumentasi";
    $("saveBtn").textContent = "Simpan Perubahan";
    $("cancelEdit").hidden = false;

    setStatus("Mode edit dokumentasi.");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


/* =========================================================
   11. DELETE DOCUMENTATION
   ========================================================= */

async function deletePost(id) {
    if (!confirm(
        "Yakin ingin menghapus dokumentasi ini?\n\n" +
        "Seluruh foto yang terkait juga akan dihapus."
    )) {
        return;
    }

    try {
        setStatus("Menghapus dokumentasi...");

        await apiRequest("/posts/" + encodeURIComponent(id), {
            method: "DELETE"
        });

        posts = posts.filter(post => post.id !== id);

        renderPosts();

        if ($("editId").value === id) {
            resetForm();
        }

        setStatus("Dokumentasi berhasil dihapus.");

    } catch (error) {
        alert(error.message);
        setStatus(error.message, true);
    }
}


/* =========================================================
   12. SAVE DOCUMENTATION
   ========================================================= */

$("postForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!isLoggedIn) {
        alert("Silakan login terlebih dahulu.");
        return;
    }

    if (isProcessing) {
        alert("Tunggu sampai proses foto selesai.");
        return;
    }

    if (!gallery.length) {
        alert("Silakan unggah minimal satu foto dokumentasi.");
        return;
    }

    const id = $("editId").value;

    const oldPost = posts.find(post => post.id === id);

    const coverIndex = Math.max(
        0,
        gallery.findIndex(photo => photo.isCover)
    );

    const photos = gallery.map(photo => ({
        image: photo.image,
        caption: photo.caption || ""
    }));

    const post = {
        title: $("title").value.trim(),
        category: $("category").value,
        date: $("date").value,
        location: $("location").value.trim(),
        description: $("description").value.trim(),
        people: $("people").value.trim(),
        activity: $("activity").value.trim(),
        photos,
        coverIndex
    };

    const saveButton = $("saveBtn");

    saveButton.disabled = true;

    try {
        setStatus("Mengirim dokumentasi ke Cloudflare...");

        const result = await apiRequest(
            id
                ? "/posts/" + encodeURIComponent(id)
                : "/posts",
            {
                method: id ? "PUT" : "POST",
                body: JSON.stringify(post)
            }
        );

        if (id) {
            posts = posts.map(item =>
                item.id === id ? result.data : item
            );
        } else {
            posts.unshift(result.data);
        }

        renderPosts();

        resetForm();

        setStatus(
            result.message || "Dokumentasi berhasil diterbitkan."
        );

    } catch (error) {
        alert(error.message);
        setStatus(error.message, true);

    } finally {
        saveButton.disabled = false;
    }
});


/* =========================================================
   13. RESET FORM
   ========================================================= */

function resetForm() {
    $("postForm").reset();

    $("editId").value = "";

    gallery = [];

    renderGallery();

    $("formTitle").textContent =
        "Terbitkan Dokumentasi Baru";

    $("saveBtn").textContent =
        "Terbitkan Dokumentasi";

    $("cancelEdit").hidden = true;

    setStatus("");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}


/* =========================================================
   14. EXPORT DATABASE BACKUP
   ========================================================= */

async function exportBackup() {
    try {
        setStatus("Menyiapkan cadangan database...");

        const result = await apiRequest("/posts");

        const data = result.data || [];

        const blob = new Blob(
            [JSON.stringify(data, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download =
            "cadangan-dokumentasi-rapi-bireuen.json";

        link.click();

        URL.revokeObjectURL(url);

        setStatus("Cadangan berhasil diekspor.");

    } catch (error) {
        alert(error.message);
        setStatus(error.message, true);
    }
}


/* =========================================================
   15. IMPORT DATABASE BACKUP
   ========================================================= */

async function importBackup(file) {
    if (!file) return;

    try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!Array.isArray(data)) {
            throw new Error("Format cadangan tidak sesuai.");
        }

        if (!data.length) {
            throw new Error("File cadangan tidak memiliki data.");
        }

        if (!confirm(
            "Impor " + data.length +
            " dokumentasi ke database Cloudflare?\n\n" +
            "Data yang sudah ada tidak akan dihapus."
        )) {
            return;
        }

        for (let i = 0; i < data.length; i++) {
            const item = data[i];

            const photos = getPhotos(item);

            const post = {
                title: item.title || "",
                category: item.category || "Lainnya",
                date: item.date || "",
                location: item.location || "",
                description: item.description || "",
                people: item.people || "",
                activity: item.activity || "",
                coverIndex: Number(item.coverIndex || 0),
                photos: photos.map(photo => ({
                    image: photo.image,
                    caption: photo.caption || ""
                }))
            };

            setStatus(
                "Mengimpor dokumentasi " +
                (i + 1) + " dari " + data.length + "..."
            );

            await apiRequest("/posts", {
                method: "POST",
                body: JSON.stringify(post)
            });
        }

        await loadPosts();

        alert("Seluruh dokumentasi berhasil diimpor.");

    } catch (error) {
        alert(
            "Proses impor berhenti.\n\n" +
            error.message +
            "\n\nDokumentasi yang sudah berhasil diimpor tetap tersimpan."
        );

        await loadPosts().catch(() => {});
    }
}


/* =========================================================
   16. EVENT HANDLERS
   ========================================================= */

$("cancelEdit").addEventListener("click", resetForm);

$("galleryFiles").addEventListener("change", event => {
    addPhotos(event.target.files);
});

$("export").addEventListener("click", exportBackup);

$("importFile").addEventListener("change", async event => {
    await importBackup(event.target.files[0]);
    event.target.value = "";
});


/* =========================================================
   17. DISABLE OLD LOCAL CLEAR ALL
   ========================================================= */

const clearButton = $("clearAll");

if (clearButton) {
    clearButton.hidden = true;
}


/* =========================================================
   18. LOGIN FORM
   ========================================================= */

if ($("loginForm")) {
    $("loginForm").addEventListener("submit", async event => {
        event.preventDefault();

        const tokenInput = $("adminToken");
        const loginButton = $("loginButton");
        const loginStatus = $("loginStatus");

        loginButton.disabled = true;

        if (loginStatus) {
            loginStatus.textContent = "Memeriksa akses...";
        }

        try {
            await login(tokenInput.value);

            tokenInput.value = "";

            if (loginStatus) {
                loginStatus.textContent = "";
            }

        } catch (error) {
            if (loginStatus) {
                loginStatus.textContent = error.message;
            }

        } finally {
            loginButton.disabled = false;
        }
    });
}


/* =========================================================
   19. LOGOUT
   ========================================================= */

if ($("logoutBtn")) {
    $("logoutBtn").addEventListener("click", () => {
        if (confirm("Keluar dari Ruang Admin?")) {
            logout();
        }
    });
}


/* =========================================================
   20. INITIALIZATION
   ========================================================= */

showLogin();

renderGallery();

validateSession();

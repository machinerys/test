const GITHUB_CONFIG = {
    owner: 'nirob-nisho', // আপনার GitHub ইউজারনেম
    repo: 'iptv-portal', // যে রিপোজিটরিতে index.html ও script.js আছে
    branch: 'main' // ডিফল্ট ব্রাঞ্চ (প্রয়োজনে 'master' করতে পারেন)
};

// যে ফাইল বা ফোল্ডারগুলো ক্যাটাগরি ট্যাব হিসেবে দেখাবে না
const IGNORED_NAMES = ['.git', '.github', 'images', 'assets', 'css', 'js', 'index.html', 'script.js', 'readme.md'];

let allCategories = [];
let folderFilesCache = {};

window.onload = () => {
    initPortal();
};

function getContentsApiUrl(path = '') {
    const cleanPath = path ? `/${encodeURIComponent(path).replace(/%2F/g, '/')}` : '';
    return `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents${cleanPath}?ref=${GITHUB_CONFIG.branch}`;
}

function getRawFileUrl(filePath) {
    const encodedPath = filePath
        .split('/')
        .map(part => encodeURIComponent(part))
        .join('/');
    return `https://raw.githubusercontent.com/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/${GITHUB_CONFIG.branch}/${encodedPath}`;
}

function formatTitleFromFilename(filename) {
    if (!filename) return "Playlist File";
    return filename.replace(/\.[^/.]+$/, "").trim() || filename;
}

async function initPortal() {
    const tabsContainer = document.getElementById("categoryTabsContainer");
    const playlistContainer = document.getElementById("playlist");
    if (!tabsContainer) return;

    try {
        const response = await fetch(getContentsApiUrl(''));
        if (!response.ok) {
            throw new Error(`GitHub API Error: ${response.status}`);
        }

        const rootItems = await response.json();

        allCategories = (Array.isArray(rootItems) ? rootItems : [])
            .filter(item =>
                item.type === 'dir' &&
                !IGNORED_NAMES.includes(item.name.toLowerCase()) &&
                !item.name.startsWith('.')
            )
            .map(item => item.name);

        renderCategoryTabs();

        if (allCategories.length === 0) {
            if (playlistContainer) {
                playlistContainer.innerHTML = `<p class="text-slate-400 text-center py-6 text-sm sm:text-base">রিপোজিটরিতে কোনো ফোল্ডার পাওয়া যায়নি। ফোল্ডার তৈরি করে ফাইল রাখুন।</p>`;
            }
            return;
        }

        loadFiles("All");
    } catch (error) {
        console.error("Error loading repository folders:", error);
        tabsContainer.innerHTML = `<span class="text-red-400 text-xs sm:text-sm py-2">ফোল্ডার লোড করা যায়নি। রিপোজিটরির নাম বা ব্রাঞ্চ যাচাই করুন।</span>`;
        if (playlistContainer) {
            playlistContainer.innerHTML = `<p class="text-red-400 text-center py-6 text-sm sm:text-base">GitHub রিপোজিটরি থেকে তথ্য আনা সম্ভব হয়নি।</p>`;
        }
    }
}

function renderCategoryTabs() {
    const tabsContainer = document.getElementById("categoryTabsContainer");
    if (!tabsContainer) return;

    tabsContainer.innerHTML = "";

    const allBtn = document.createElement("button");
    allBtn.className = "category-btn px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500 text-slate-950 shadow-md transition-all shrink-0 cursor-pointer";
    allBtn.innerText = "🌐 All";
    allBtn.onclick = () => switchCategory("All", allBtn);
    tabsContainer.appendChild(allBtn);

    allCategories.forEach(folderName => {
        const btn = document.createElement("button");
        btn.className = "category-btn px-4 py-2 rounded-xl text-sm font-semibold bg-slate-800 text-slate-300 border border-slate-700/60 hover:bg-slate-700 transition-all shrink-0 cursor-pointer";
        btn.innerText = `📁 ${folderName}`;
        btn.onclick = () => switchCategory(folderName, btn);
        tabsContainer.appendChild(btn);
    });
}

function switchCategory(categoryName, btnElement) {
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.remove('bg-emerald-500', 'text-slate-950', 'shadow-md');
        btn.classList.add('bg-slate-800', 'text-slate-300', 'border', 'border-slate-700/60', 'hover:bg-slate-700');
    });

    if (btnElement) {
        btnElement.classList.remove('bg-slate-800', 'text-slate-300', 'border', 'border-slate-700/60', 'hover:bg-slate-700');
        btnElement.classList.add('bg-emerald-500', 'text-slate-950', 'shadow-md');
    }

    const titleElem = document.getElementById('currentCategoryTitle');
    if (titleElem) titleElem.innerText = categoryName;

    loadFiles(categoryName);
}

async function fetchFolderFiles(folderName) {
    if (folderFilesCache[folderName]) {
        return folderFilesCache[folderName];
    }

    const response = await fetch(getContentsApiUrl(folderName));
    if (!response.ok) {
        throw new Error(`Failed to fetch folder ${folderName}: ${response.status}`);
    }

    const items = await response.json();
    const files = (Array.isArray(items) ? items : [])
        .filter(item =>
            item.type === 'file' &&
            !item.name.startsWith('.') &&
            !/\.(png|jpg|jpeg|webp|gif|svg)$/i.test(item.name)
        )
        .map(item => {
            const filePath = `${folderName}/${item.name}`;
            return {
                name: item.name,
                displayName: item.name,
                title: formatTitleFromFilename(item.name),
                category: folderName,
                download_url: item.download_url || getRawFileUrl(filePath)
            };
        });

    folderFilesCache[folderName] = files;
    return files;
}

async function loadFiles(targetCategory) {
    const playlistContainer = document.getElementById("playlist");
    if (!playlistContainer) return;

    playlistContainer.innerHTML = `<p class="text-slate-400 text-center py-6 text-sm sm:text-base">Loading files...</p>`;

    try {
        const categoriesToFetch = targetCategory === "All" ? allCategories : [targetCategory];
        let collectedFiles = [];

        for (const catName of categoriesToFetch) {
            try {
                const files = await fetchFolderFiles(catName);
                collectedFiles = collectedFiles.concat(files);
            } catch (err) {
                console.error(`Error in folder ${catName}:`, err);
            }
        }

        if (collectedFiles.length === 0) {
            playlistContainer.innerHTML = `<p class="text-slate-400 text-center py-6 text-sm sm:text-base">এই ফোল্ডারে কোনো ফাইল পাওয়া যায়নি।</p>`;
            return;
        }

        playlistContainer.innerHTML = "";

        collectedFiles.forEach((fileObj) => {
            const fileItem = document.createElement('div');
            fileItem.className = "bg-slate-700/40 hover:bg-slate-700/70 transition-all rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-600/40 shadow-sm";

            fileItem.innerHTML = `
                <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                        <h3 class="font-bold text-slate-100 text-base sm:text-lg flex items-center gap-2 min-w-0">
                            <span class="text-emerald-400 shrink-0">📄</span>
                            <span class="truncate" title="${fileObj.title}">${fileObj.title}</span>
                        </h3>
                        <span class="text-[11px] font-mono bg-slate-800 text-emerald-400 px-2.5 py-0.5 rounded border border-slate-700 shrink-0">${fileObj.category}</span>
                    </div>
                    <p class="text-xs text-slate-400 font-mono truncate" title="${fileObj.name}">ফাইল: <span class="text-slate-300">${fileObj.displayName}</span></p>
                </div>

                <div class="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <button class="copy-btn flex-1 sm:flex-none bg-slate-600 hover:bg-slate-500 text-slate-200 font-medium px-3.5 py-2 rounded-lg text-xs sm:text-sm text-center transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95">
                        🔗 Copy Link
                    </button>
                    <button class="download-btn flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-4 py-2 rounded-lg text-xs sm:text-sm text-center transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95">
                        📥 Download
                    </button>
                </div>
            `;

            const copyBtn = fileItem.querySelector('.copy-btn');
            copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(fileObj.download_url).then(() => {
                    const originalText = copyBtn.innerHTML;
                    copyBtn.innerHTML = "✅ Copied!";
                    copyBtn.classList.remove("bg-slate-600", "hover:bg-slate-500");
                    copyBtn.classList.add("bg-sky-600", "hover:bg-sky-500");

                    setTimeout(() => {
                        copyBtn.innerHTML = originalText;
                        copyBtn.classList.remove("bg-sky-600", "hover:bg-sky-500");
                        copyBtn.classList.add("bg-slate-600", "hover:bg-slate-500");
                    }, 2000);
                }).catch(() => {
                    alert("Failed to copy link.");
                });
            });

            const downloadBtn = fileItem.querySelector('.download-btn');
            downloadBtn.addEventListener('click', async () => {
                const originalHtml = downloadBtn.innerHTML;
                try {
                    downloadBtn.innerHTML = "⏳ Downloading...";
                    const response = await fetch(fileObj.download_url);
                    if (!response.ok) throw new Error("Network response failed");
                    const blob = await response.blob();
                    const blobUrl = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = blobUrl;
                    a.download = fileObj.name;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    window.URL.revokeObjectURL(blobUrl);
                } catch (e) {
                    window.open(fileObj.download_url, '_blank');
                } finally {
                    downloadBtn.innerHTML = originalHtml;
                }
            });

            playlistContainer.appendChild(fileItem);
        });
    } catch (error) {
        console.error("Error loading files from GitHub:", error);
        playlistContainer.innerHTML = `<p class="text-red-400 text-center py-6 text-sm sm:text-base">GitHub থেকে ফাইলগুলো লোড করা যায়নি।</p>`;
    }
}

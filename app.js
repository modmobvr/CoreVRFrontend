const API_BASE = 'http://localhost:3000';
const state = { videos: [], user: null };
const byId = id => document.getElementById(id);
const token = () => localStorage.getItem('corevrToken');
const mediaUrl = path => path && (/^https?:\/\//i.test(path) ? path : `${API_BASE}/${String(path).replace(/^\//, '')}`);

function setStatus(message, isError = false) {
    const status = document.querySelector('#authGate.active #authStatus, #authGate.active #verifyStatus, #authGate.active #loginStatus') || byId('status');
    if (status) { status.textContent = message; status.className = isError ? 'error' : 'status'; }
}

async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (token()) headers.set('Authorization', `Bearer ${token()}`);
    let response;
    try { response = await fetch(`${API_BASE}${path}`, { ...options, headers }); }
    catch (error) { throw new Error('CoreVR backend is unavailable. Start the server on port 3000.'); }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
    return payload;
}

function showScreen(id) {
    if (id === 'studioScreen') {
        byId('studioScreen').style.display = 'flex';
        document.body.classList.add('studio-open');
        return;
    }
    if (id === 'homeScreen') {
        byId('studioScreen').style.display = 'none';
        document.body.classList.remove('studio-open');
    }
    document.querySelectorAll('.screen').forEach(screen => { screen.style.display = 'none'; });
    const screen = byId(id); if (screen) screen.style.display = 'block';
}

function renderUserSearchResults(users) {
    const container = byId('userSearchResults');
    container.replaceChildren(...users.map(user => {
        const result = document.createElement('button');
        result.type = 'button'; result.className = 'user-search-result';
        const avatar = document.createElement('img'); avatar.src = mediaUrl(user.avatar); avatar.alt = '';
        const text = document.createElement('span'); text.innerHTML = `<strong></strong><small></small>`;
        text.children[0].textContent = `@${user.username}`;
        text.children[1].textContent = user.officialName || '';
        result.append(avatar, text); result.addEventListener('click', () => openUserProfile(user.id));
        return result;
    }));
    container.hidden = !users.length;
}

async function searchUsers(query) {
    const users = await request(`/api/users/search?q=${encodeURIComponent(query)}`);
    renderUserSearchResults(users);
    return users;
}

async function openUserProfile(id) {
    const result = await request(`/api/users/${encodeURIComponent(id)}`);
    const { user, videos } = result;
    byId('publicBanner').style.backgroundImage = user.banner ? `url(${mediaUrl(user.banner)})` : '';
    byId('publicAvatarImage').src = mediaUrl(user.avatar);
    byId('publicAvatar').classList.toggle('has-avatar', Boolean(user.avatar));
    byId('publicNickname').innerHTML = '';
    const name = document.createElement('span'); name.textContent = `@${user.username}`; byId('publicNickname').appendChild(name);
    if (user.isVerified) { const badge = document.createElement('span'); badge.className = 'verified-badge'; badge.textContent = '✓'; badge.title = 'Verified creator'; byId('publicNickname').appendChild(badge); }
    byId('publicOfficialName').textContent = user.officialName || '';
    byId('publicDescription').textContent = user.description || 'No channel description yet.';
    byId('publicVideos').replaceChildren(...videos.map(video => createVideoCard(video)));
    byId('publicEmpty').style.display = videos.length ? 'none' : 'block';
    byId('userSearchResults').hidden = true;
    showScreen('publicProfileScreen');
}

function showAuth(mode = 'signup') {
    byId('signupScreen').style.setProperty('display', mode === 'signup' ? 'block' : 'none', 'important');
    byId('loginScreen').style.setProperty('display', mode === 'login' ? 'block' : 'none', 'important');
    byId('verifyScreen').style.setProperty('display', mode === 'verify' ? 'block' : 'none', 'important');
    byId('authGate')?.classList.add('active');
}

function showApp() {
    byId('authGate')?.classList.remove('active');
    showScreen('homeScreen');
    renderUser();
    loadVideos().catch(error => setStatus(error.message, true));
}

async function submitSignup(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = form.password.value;
    if (password !== form.confirmPassword.value) return setStatus('Passwords do not match', true);
    try {
        const result = await request('/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.email.value, officialName: form.officialName.value, username: form.username.value, password }) });
        byId('verify-email').value = result.email || form.email.value;
        showAuth('verify');
    } catch (error) { setStatus(error.message, true); }
}

async function submitLogin(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
        const result = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.email.value, password: form.password.value }) });
        saveSession(result); showApp();
    } catch (error) { setStatus(error.message, true); if (error.message.includes('verify your email')) { byId('verify-email').value = form.email.value; showAuth('verify'); } }
}

async function verifyCode(event) {
    event?.preventDefault();
    const email = byId('verify-email').value.trim();
    const code = byId('verify-code').value.trim();
    try {
        const result = await request('/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code }) });
        if (!result.success) throw new Error(result.message || 'Verification failed.');
        byId('loginForm').email.value = email;
        showAuth('login');
        setStatus('Email verified. You can sign in now.');
    } catch (error) { setStatus(error.message, true); }
}

function saveSession(result) {
    localStorage.setItem('corevrToken', result.token);
    localStorage.setItem('corevrUser', JSON.stringify(result.user));
    state.user = result.user;
}

function renderUser() {
    const user = state.user || {};
    const avatar = user.avatar ? mediaUrl(user.avatar) : '';
    byId('userProfile').classList.toggle('has-avatar', Boolean(avatar));
    byId('headerAvatar').src = avatar;
    byId('profileAvatarImage').src = avatar;
    byId('profileAvatar').classList.toggle('has-avatar', Boolean(avatar));
    byId('profileName').value = user.username || '';
    byId('channelNickname').textContent = user.username || '';
    byId('channelOfficialName').textContent = user.officialName ? `Official name: ${user.officialName}` : '';
    byId('channelDescription').textContent = user.description || 'No channel description yet.';
    byId('channelBanner').style.backgroundImage = user.banner ? `url(${mediaUrl(user.banner)})` : '';
    byId('profileDescription').value = user.description || '';
    byId('profileOfficialName').value = user.officialName || '';
    byId('creatorStatus').textContent = `Posting as ${user.username || user.email}`;
    const ownVideos = state.videos.filter(video => video.creatorId === user.id);
    byId('channelVideos').replaceChildren(...ownVideos.map(video => createVideoCard(video, true)));
    byId('channelEmpty').style.display = ownVideos.length ? 'none' : 'block';
}

async function loadVideos() {
    setStatus('Loading videos...');
    state.videos = await request('/api/videos');
    renderVideos(state.videos);
    byId('emptyHome').style.display = state.videos.length ? 'none' : 'flex';
    setStatus(state.videos.length ? `${state.videos.length} videos` : 'No videos yet. Be the first to post.');
}

function renderVideos(videos) {
    const grid = byId('videoGrid');
    grid.replaceChildren(...videos.map(video => {
        const card = document.createElement('article'); card.className = 'video-card'; card.tabIndex = 0;
        const thumbnail = document.createElement('div'); thumbnail.className = 'video-thumbnail';
        if (video.thumbnail) { const image = document.createElement('img'); image.src = mediaUrl(video.thumbnail); image.alt = video.title; thumbnail.appendChild(image); }
        else thumbnail.textContent = '▶';
        const info = document.createElement('div'); info.className = 'video-info-card';
        info.innerHTML = `<p class="video-title"></p><p class="video-meta"></p><p class="video-meta"></p>`;
        info.children[0].textContent = video.title || 'Untitled video';
        info.children[1].textContent = video.channel || 'Creator';
        info.children[2].textContent = `${Number(video.views || 0).toLocaleString()} views · ${video.category || 'VR'}`;
        const tags = document.createElement('div'); tags.className = 'tag-list card-tags'; renderTags(tags, video.tags || []); info.appendChild(tags);
        card.append(thumbnail, info);
        card.addEventListener('click', () => openVideo(video.id));
        return card;
    }));
}

function createVideoCard(video, canDelete = false) {
    const card = document.createElement('article'); card.className = 'video-card';
    const thumbnail = document.createElement('div'); thumbnail.className = 'video-thumbnail';
    if (video.thumbnail) { const image = document.createElement('img'); image.src = mediaUrl(video.thumbnail); image.alt = video.title; thumbnail.appendChild(image); } else thumbnail.textContent = '▶';
    const info = document.createElement('div'); info.className = 'video-info-card';
    const title = document.createElement('p'); title.className = 'video-title'; title.textContent = video.title || 'Untitled video';
    const meta = document.createElement('p'); meta.className = 'video-meta'; meta.textContent = `${video.channel || 'Creator'} · ${Number(video.views || 0).toLocaleString()} views`;
    const tags = document.createElement('div'); tags.className = 'tag-list card-tags'; renderTags(tags, video.tags || []);
    info.append(title, meta, tags);
    if (canDelete) {
        const deleteButton = document.createElement('button');
        deleteButton.className = 'delete-video'; deleteButton.type = 'button'; deleteButton.textContent = 'Delete video';
        deleteButton.addEventListener('click', event => { event.stopPropagation(); deleteVideo(video.id); });
        info.appendChild(deleteButton);
    }
    card.append(thumbnail, info); card.addEventListener('click', () => openVideo(video.id)); return card;
}

async function deleteVideo(id) {
    if (!window.confirm('Delete this video permanently?')) return;
    try { await request(`/api/videos/${encodeURIComponent(id)}`, { method: 'DELETE' }); await loadVideos(); renderUser(); setStatus('Video deleted'); }
    catch (error) { setStatus(error.message, true); }
}

async function openVideo(id) {
    try {
        const video = await request(`/api/video/${encodeURIComponent(id)}`);
        const player = byId('videoPlayer'); player.replaceChildren();
        if (video.file) { const element = document.createElement('video'); element.controls = true; element.src = mediaUrl(video.file); player.appendChild(element); }
        else player.textContent = 'This post has no playable video file.';
        byId('videoTitle').textContent = video.title; byId('videoChannel').textContent = video.channel; byId('videoMeta').textContent = `${video.category} · ${video.description || ''}`;
        renderTags(byId('videoTags'), video.tags || []);
        await loadRecommendationsForVideo(id);
        showScreen('videoScreen');
    } catch (error) { setStatus(error.message, true); }
}

async function saveProfile(event) {
    event.preventDefault();
    try { const data = new FormData(); data.set('username', byId('profileName').value); data.set('officialName', byId('profileOfficialName').value); data.set('description', byId('profileDescription').value); if (byId('profileAvatarFile').files[0]) data.set('avatar', byId('profileAvatarFile').files[0]); if (byId('profileBannerFile').files[0]) data.set('banner', byId('profileBannerFile').files[0]); const user = await request('/auth/profile', { method: 'PATCH', body: data }); state.user = user; localStorage.setItem('corevrUser', JSON.stringify(user)); renderUser(); setStatus('Profile updated'); }
    catch (error) { setStatus(error.message, true); }
}

async function uploadVideo(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try { const data = new FormData(form); const tags = byId('upload-tags').value.split(',').map(tag => tag.trim().toLowerCase()).filter(Boolean); data.set('tags', JSON.stringify([...new Set(tags)])); await request('/studio/upload', { method: 'POST', body: data }); form.reset(); showScreen('homeScreen'); await loadVideos(); setStatus('Your video was posted'); }
    catch (error) { setStatus(error.message, true); }
}

function logout() { localStorage.removeItem('corevrToken'); localStorage.removeItem('corevrUser'); state.user = null; showAuth('login'); }
function searchVideos() { const query = byId('searchBox').value.toLowerCase().trim(); renderVideos(state.videos.filter(video => `${video.title} ${video.channel} ${video.description} ${(video.tags || []).join(' ')}`.toLowerCase().includes(query))); }

function renderTags(container, tags) { if (!container) return; container.replaceChildren(...tags.map(tag => { const chip = document.createElement('button'); chip.className = 'tag'; chip.type = 'button'; chip.textContent = `#${tag}`; chip.addEventListener('click', event => { event.stopPropagation(); openTag(tag); }); return chip; })); }
async function loadTags() { const tags = await request('/api/tags'); renderTags(byId('tagList'), tags.map(tag => tag.name)); }
async function loadTrendingTags() { const tags = await request('/api/tags/trending'); renderTags(byId('trendingTags'), tags.map(tag => tag.name)); }
async function openTag(tag) { const videos = await request(`/api/videos/byTag/${encodeURIComponent(tag)}`); state.videos = videos; renderVideos(videos); showScreen('homeScreen'); setStatus(`${videos.length} videos tagged #${tag}`); }
async function searchTags() { const query = byId('tagSearchBox').value.trim(); const tags = await request(`/api/tags/search?q=${encodeURIComponent(query)}`); renderTags(byId('tagList'), tags.map(tag => tag.name)); }
async function loadRecommendationsForVideo(id) { const videos = await request(`/api/recommendations/video/${encodeURIComponent(id)}`); renderRecommended(videos); }
function renderRecommended(videos) { const list = byId('recommendedList'); if (list) list.replaceChildren(...videos.map(createVideoCard)); }

async function init() {
    byId('signupForm').addEventListener('submit', submitSignup); byId('loginForm').addEventListener('submit', submitLogin); byId('verifyForm').addEventListener('submit', verifyCode); byId('profileForm').addEventListener('submit', saveProfile); byId('uploadForm').addEventListener('submit', uploadVideo);
    byId('searchBtn').addEventListener('click', () => { const query = byId('searchBox').value.trim(); if (query) searchUsers(query).catch(error => setStatus(error.message, true)); }); byId('searchBox').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); const query = event.currentTarget.value.trim(); if (query) searchUsers(query).catch(error => setStatus(error.message, true)); } }); byId('menuBtn').addEventListener('click', () => byId('sidebar').classList.toggle('collapsed')); byId('userProfile').addEventListener('click', () => { showScreen('profileScreen'); renderUser(); }); byId('logoutBtn').addEventListener('click', logout); byId('studioBtn').addEventListener('click', () => showScreen('studioScreen')); byId('closeVideoScreen').addEventListener('click', showApp); byId('toLogin').addEventListener('click', () => showAuth('login')); byId('toSignup').addEventListener('click', () => showAuth('signup')); byId('verifyToLogin').addEventListener('click', () => showAuth('login'));
    byId('homeCreate').addEventListener('click', () => showScreen('studioScreen')); byId('emptyCreate').addEventListener('click', () => showScreen('studioScreen')); byId('closeStudio').addEventListener('click', () => showScreen('homeScreen')); byId('tagSearchBtn').addEventListener('click', searchTags); byId('tagSearchBox').addEventListener('keydown', event => { if (event.key === 'Enter') searchTags(); });
    byId('bannerFileButton').addEventListener('click', () => byId('bannerFile').click());
    byId('bannerFile').addEventListener('change', event => { const file = event.target.files[0]; if (file) { byId('profileBannerFile').files = event.target.files; byId('channelBanner').style.backgroundImage = `url(${URL.createObjectURL(file)})`; } });
    byId('profileAvatarFile').addEventListener('change', event => { const file = event.target.files[0]; if (file) { byId('avatarCropPreview').style.backgroundImage = `url(${URL.createObjectURL(file)})`; byId('profileAvatarImage').src = URL.createObjectURL(file); } });
    byId('avatarScale').addEventListener('input', event => { byId('avatarCropPreview').style.backgroundSize = `${event.target.value * 100}%`; });
    byId('avatarCropPreview').addEventListener('pointermove', event => { if (event.buttons) { const rect = event.currentTarget.getBoundingClientRect(); event.currentTarget.style.backgroundPosition = `${((event.clientX - rect.left) / rect.width) * 100}% ${((event.clientY - rect.top) / rect.height) * 100}%`; } });
    document.querySelectorAll('.topic').forEach(button => button.addEventListener('click', () => {
        document.querySelectorAll('.topic').forEach(item => item.classList.remove('active'));
        button.classList.add('active');
        const topic = button.textContent;
        if (topic === 'All') return loadVideos();
        const category = topic === 'Experiences' ? 'VR Experiences' : topic === 'Tutorials' ? 'VR Tutorials' : topic === 'Game Development' ? 'VR Game Development' : topic;
        request(`/api/videos?category=${encodeURIComponent(category)}`).then(videos => { state.videos = videos; renderVideos(videos); }).catch(error => setStatus(error.message, true));
    }));
    try { if (!token()) return showAuth('signup'); state.user = await request('/auth/me'); showApp(); } catch (error) { localStorage.removeItem('corevrToken'); showAuth('login'); }
}

document.addEventListener('DOMContentLoaded', init);
Object.assign(window, { showScreen, showAuth, switchScreen: showScreen, verifyCode, logout, loadTags, loadTrendingTags, openTag, searchTags, loadRecommendationsForVideo, deleteVideo, searchUsers, openUserProfile });

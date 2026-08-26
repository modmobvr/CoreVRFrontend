const API_BASE = 'http://localhost:3000';

function setTheme(theme) {
    if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('theme', theme);
    document.querySelectorAll('#themeToggle').forEach(button => {
        button.textContent = theme === 'dark' ? '☀️' : '🌙';
    });
}

function initTheme() {
    setTheme(localStorage.getItem('theme') || 'light');
    document.getElementById('themeToggle')?.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'light';
        setTheme(current === 'dark' ? 'light' : 'dark');
    });
}

function showAuthError(message) {
    let status = document.getElementById('status');
    if (!status) {
        status = document.createElement('p');
        status.id = 'status';
        status.className = 'error';
        document.querySelector('.auth-box')?.appendChild(status);
    }
    status.textContent = message;
}

async function authRequest(path, body) {
    let response;
    try {
        response = await fetch(`${API_BASE}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    } catch (error) {
        throw new Error('CoreVR backend is unavailable. Start the server on port 3000.');
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
    return payload;
}

async function login(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const username = form.querySelector('[name="username"], [name="email"], #email')?.value.trim();
    const password = form.querySelector('[name="password"], #password')?.value;
    try {
        const user = await authRequest('/auth/login', { username, password });
        if (!user) throw new Error('Invalid username or password');
        localStorage.setItem('corevrToken', user.token);
        localStorage.setItem('corevrUser', JSON.stringify(user.user));
        window.location.href = 'index.html';
    } catch (error) { showAuthError(error.message); }
}

async function signup(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const inputs = [...form.querySelectorAll('input')];
    const passwords = inputs.filter(input => input.type === 'password');
    const email = form.querySelector('[type="email"]')?.value.trim();
    const username = form.querySelector('[name="username"]')?.value.trim() || email;
    try {
        if (passwords.length > 1 && passwords[0].value !== passwords[1].value) throw new Error('Passwords do not match');
        const user = await authRequest('/auth/signup', { username, password: passwords[0]?.value });
        localStorage.setItem('corevrToken', user.token);
        localStorage.setItem('corevrUser', JSON.stringify(user.user));
        window.location.href = 'index.html';
    } catch (error) { showAuthError(error.message); }
}

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    document.getElementById('loginForm')?.addEventListener('submit', login);
    document.getElementById('signupForm')?.addEventListener('submit', signup);
});

Object.assign(window, { login, signup, setTheme, initTheme });

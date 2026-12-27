const input = document.getElementById('user-input');
const btn = document.getElementById('send-btn');
const history = document.getElementById('chat-history');
const menuItems = document.querySelectorAll('.menu-item');
const panels = document.querySelectorAll('.panel');

// Настройки интерфейса
const themeSelect = document.getElementById('theme-select');
const fontSizeSelect = document.getElementById('fontsize-select');
const radiusSelect = document.getElementById('radius-select');
const timeToggle = document.getElementById('time-toggle');
const animToggle = document.getElementById('anim-toggle');
const saveSettingsBtn = document.getElementById('save-settings-btn');
const settingsStatus = document.getElementById('settings-status');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history-btn');

// Элементы аккаунта
const userInfoBtn = document.getElementById('user-info-btn');
const userAvatar = document.getElementById('user-avatar');
const userNameSpan = document.getElementById('user-name');
const logoutBtn = document.getElementById('logout-btn');

// Модальное окно
const authModal = document.getElementById('auth-modal');
const authLogin = document.getElementById('auth-login');
const authPassword = document.getElementById('auth-password');
const authError = document.getElementById('auth-error');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const authCancelBtn = document.getElementById('auth-cancel-btn');
const authSwitchRegister = document.getElementById('auth-switch-register');

const WELCOME_TEXT = 'Привет! Я Nevfy - готов помочь тебе. Отвечу на любые вопросы по таким предметам, как физика, информатика, а также алгебра и геометрия для 9-11 классов. Спроси что-нибудь!';

const SYSTEM_PROMPT = 'Ты - школьный ИИ-помощник Nevfy для учеников 9-11 классов. Отвечай на учебные вопросы по информатике, математике (алгебре и геометрии) и физике. Если вопрос не по учёбе, вежливо откажись одной фразой: "Я отвечаю только на учебные вопросы по информатике, математике и физике." Отвечай на русском языке, кратко, без английских вставок, без примеров кода на Python, если пользователь прямо не попросил код. Не используй LaTeX и символы \\[ \\] \\( \\) - пиши формулы обычным текстом. ВАЖНО: при решении любых примеров и уравнений сначала обязательно расписывай порядок действий по шагам, потом пиши итоговый ответ. Не пытайся угадать ответ сразу.';

// Запретные темы (рецепты, спорт, погода, политика и т.д.; фильмы и игры разрешены)
const OFFTOPIC_KEYWORDS = [
    'рецепт', 'приготов', 'сварить', 'запечь', 'пожарить', 'борщ', 'пицц', 'суп', 'салат',
    'выпечк', 'тесто', 'десерт', 'торт', 'печенье', 'блин', 'каша', 'макарон', 'куриц', 'мясо',
    'рыба', 'овощ', 'фрукт', 'напиток', 'коктейль', 'соус', 'маринад', 'бутерброд', 'завтрак',
    'ужин', 'обед', 'кулинар', 'еда', 'блюдо',
    'музык', 'песня', 'певец', 'группа', 'концерт', 'альбом', 'трек',
    'футбол', 'хоккей', 'баскетбол', 'спорт', 'матч', 'чемпионат', 'тренер', 'олимпиад',
    'погода', 'прогноз', 'дождь', 'снег',
    'политик', 'президент', 'выборы', 'партия', 'война', 'религи', 'церковь', 'бог',
    'отношен', 'любовь', 'свидан', 'девушк', 'парн', 'дружб',
    'болезнь', 'симптом', 'лечен', 'таблетк', 'врач', 'диагноз', 'здоров',
    'путешеств', 'отпуск', 'отель', 'билет', 'курорт',
    'купить', 'цена', 'скидк', 'магазин', 'товар', 'одежд', 'мода', 'стиль',
    'анекдот', 'шутк', 'прикол', 'мем', 'смешн',
    'гороскоп', 'знак зодиак', 'астролог',
    'собака', 'кошка', 'кот', 'пёс', 'пес', 'животн', 'питомец',
    'знаменитост', 'блогер', 'тикток', 'instagram', 'инстаграм', 'вк', 'телеграм'
];

function isOfftopicQuestion(question) {
    const q = question.toLowerCase();
    // Проверяем по границам слов, чтобы не ловить куски слов внутри учебных терминов
    return OFFTOPIC_KEYWORDS.some(word => {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp('(^|[^а-яёa-z])' + escaped + '([^а-яёa-z]|$)', 'i');
        return re.test(q);
    });
}

// Если вопрос — простое арифметическое выражение, возвращает пошаговую подсказку для модели
function solveSimpleMath(text) {
    const cleaned = text.replace(/\s+/g, '');
    if (!/^[0-9+\-*/().]+$/.test(cleaned)) return null;

    try {
        const result = Function('"use strict"; return (' + cleaned + ')')();
        if (typeof result !== 'number' || !isFinite(result)) return null;

        if (!/[*/]/.test(cleaned)) {
            return `Посчитай по шагам: ${cleaned} = ${result}. Итог: ${result}.`;
        }

        return `Сначала умножение/деление, потом сложение/вычитание. Выражение ${cleaned} равно ${result}. Не пиши слово "инструкция", просто дай короткое пошаговое решение и итог ${result}.`;
    } catch (e) {
        return null;
    }
}

let selectedModel = localStorage.getItem('webllm_model') || 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';

let messages = [
    { role: 'system', content: SYSTEM_PROMPT }
];

let isRegisterMode = false;
let currentUser = localStorage.getItem('nevfy_user') || null;
let showMessageTime = false;

// ================= WebLLM =================
let webllmEngine = null;
let webllmLoading = false;
let isGenerating = false;

let cachedCreateMLCEngine = null;

async function loadCreateMLCEngine() {
    if (cachedCreateMLCEngine) return cachedCreateMLCEngine;

    const urls = [
        'https://esm.run/@mlc-ai/web-llm',
        'https://esm.sh/@mlc-ai/web-llm',
        'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.70/+esm'
    ];

    let lastErr = null;
    for (const url of urls) {
        try {
            console.log('Пробуем загрузить WebLLM с', url);
            const mod = await import(url);
            if (mod && mod.CreateMLCEngine) {
                cachedCreateMLCEngine = mod.CreateMLCEngine;
                console.log('WebLLM успешно загружен с', url);
                return cachedCreateMLCEngine;
            }
        } catch (e) {
            console.warn('Не удалось загрузить WebLLM с', url, e.message);
            lastErr = e;
        }
    }

    throw new Error('Не удалось загрузить WebLLM ни с одного CDN: ' + (lastErr ? lastErr.message : 'неизвестная ошибка'));
}

async function initWebLLM() {
    if (webllmEngine) return webllmEngine;
    if (webllmLoading) {
        while (webllmLoading) {
            await new Promise(r => setTimeout(r, 500));
        }
        if (!webllmEngine) throw new Error('Не удалось загрузить модель.');
        return webllmEngine;
    }

    webllmLoading = true;

    try {
        if (!navigator.gpu) {
            throw new Error('WebGPU не поддерживается этим браузером. Открой сайт в Chrome или Edge.');
        }

        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) {
            throw new Error('WebGPU недоступен. Проверь, включено ли аппаратное ускорение в настройках браузера.');
        }

        const CreateMLCEngine = await loadCreateMLCEngine();

        webllmEngine = await CreateMLCEngine(selectedModel, {
            initProgressCallback: (progress) => {
                console.log('WebLLM загрузка:', progress.text || progress);
            }
        });

        return webllmEngine;
    } finally {
        webllmLoading = false;
    }
}

async function askWebLLM(question) {
    if (isGenerating) {
        throw new Error('Подожди, предыдущий ответ ещё генерируется.');
    }

    isGenerating = true;

    const mathHint = solveSimpleMath(question);
    if (mathHint) {
        messages.push({
            role: 'user',
            content: `${question}\n\n[Инструкция для помощника: ${mathHint}]`
        });
    } else {
        messages.push({ role: 'user', content: question });
    }

    try {
        if (!webllmEngine) {
            const loadingNotice = document.createElement('div');
            loadingNotice.className = 'message assistant';
            loadingNotice.innerHTML = '<div class="bubble">Загружаю модель в браузер (первый раз может занять несколько минут)...</div>';
            history.appendChild(loadingNotice);
            history.scrollTop = history.scrollHeight;

            try {
                await initWebLLM();
            } finally {
                loadingNotice.remove();
            }
        }

        const completion = await webllmEngine.chat.completions.create({
            messages: messages,
            stream: false
        });

        const reply = completion.choices[0].message.content;
        messages.push({ role: 'assistant', content: reply });
        return reply;

    } catch (err) {
        webllmEngine = null;
        messages.pop();
        throw err;

    } finally {
        isGenerating = false;
    }
}

// ================= Аккаунты =================
function getUsers() {
    return JSON.parse(localStorage.getItem('nevfy_users') || '{}');
}

function saveUsers(users) {
    localStorage.setItem('nevfy_users', JSON.stringify(users));
}

function simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return 'h' + hash;
}

function updateUserUI() {
    if (currentUser) {
        userNameSpan.textContent = currentUser;
        userAvatar.textContent = currentUser.charAt(0).toUpperCase();
        logoutBtn.style.display = 'block';
    } else {
        userNameSpan.textContent = 'Войти в аккаунт';
        userAvatar.textContent = 'У';
        logoutBtn.style.display = 'none';
    }
}

userInfoBtn.addEventListener('click', () => {
    if (currentUser) return;
    openAuthModal(false);
});

logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('nevfy_user');
    currentUser = null;
    currentChat = null;
    updateUserUI();
    location.reload();
});

function openAuthModal(register) {
    isRegisterMode = register;
    authModal.style.display = 'flex';
    authError.style.display = 'none';
    authLogin.value = '';
    authPassword.value = '';
    authSubmitBtn.textContent = register ? 'Зарегистрироваться' : 'Войти';
    authSwitchRegister.textContent = register ? 'Войти' : 'Зарегистрироваться';
    document.querySelector('#auth-modal h2').textContent = register ? 'Регистрация' : 'Вход в аккаунт';
}

authCancelBtn.addEventListener('click', () => {
    authModal.style.display = 'none';
});

authSwitchRegister.addEventListener('click', () => {
    openAuthModal(!isRegisterMode);
});

authSubmitBtn.addEventListener('click', () => {
    const login = authLogin.value.trim();
    const pass = authPassword.value;

    if (!login || !pass) {
        authError.textContent = 'Введите логин и пароль.';
        authError.style.display = 'block';
        return;
    }

    const users = getUsers();
    const hashed = simpleHash(pass);

    if (isRegisterMode) {
        if (users[login]) {
            authError.textContent = 'Такой логин уже существует.';
            authError.style.display = 'block';
            return;
        }
        users[login] = hashed;
        saveUsers(users);
        localStorage.setItem('nevfy_user', login);
        currentUser = login;
        authModal.style.display = 'none';
        updateUserUI();
        resetChatUI();
    } else {
        if (!users[login] || users[login] !== hashed) {
            authError.textContent = 'Неверный логин или пароль.';
            authError.style.display = 'block';
            return;
        }
        localStorage.setItem('nevfy_user', login);
        currentUser = login;
        authModal.style.display = 'none';
        updateUserUI();
        resetChatUI();
    }
});

function resetChatUI() {
    currentChat = null;
    history.innerHTML = '';
    messages = [{ role: 'system', content: SYSTEM_PROMPT }];
    addMessage(WELCOME_TEXT, false, true);
}

// ================= Очистка ответа =================
function formatReply(text) {
    return text
        .replace(/\\\[/g, '')
        .replace(/\\\]/g, '')
        .replace(/\\\(/g, '')
        .replace(/\\\)/g, '')
        .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1 / $2')
        .replace(/\\text\{([^}]+)\}/g, '$1')
        .replace(/\\cos/g, 'cos')
        .replace(/\\sin/g, 'sin')
        .replace(/\\tan/g, 'tan')
        .replace(/\\theta/g, 'угол')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/```[a-z]*\n?/g, '')
        .replace(/```/g, '');
}

// ================= IndexedDB =================
const DB_NAME = 'nevfyDB';
const DB_VERSION = 1;
let db;

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (e) => {
            const database = e.target.result;
            if (!database.objectStoreNames.contains('chats')) {
                const store = database.createObjectStore('chats', { keyPath: 'id', autoIncrement: true });
                store.createIndex('createdAt', 'createdAt');
                store.createIndex('user', 'user');
            }
        };

        request.onsuccess = (e) => {
            db = e.target.result;
            resolve(db);
        };

        request.onerror = (e) => reject(e.target.error);
    });
}

function dbAddChat(chat) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction('chats', 'readwrite');
        const store = tx.objectStore('chats');
        const req = store.add(chat);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function dbGetAllChats() {
    return new Promise((resolve, reject) => {
        const tx = db.transaction('chats', 'readonly');
        const store = tx.objectStore('chats');
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function dbUpdateChat(chat) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction('chats', 'readwrite');
        const store = tx.objectStore('chats');
        const req = store.put(chat);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function dbDeleteChat(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction('chats', 'readwrite');
        const store = tx.objectStore('chats');
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
}

// ================= Текущий чат =================
let currentChat = null;

function makeChatTitle(question) {
    const clean = question.replace(/\s+/g, ' ').trim();
    const short = clean.length > 40 ? clean.slice(0, 40) + '...' : clean;
    return short || 'Новый чат';
}

async function ensureChatStarted(firstQuestion) {
    if (currentChat) return;
    currentChat = {
        title: makeChatTitle(firstQuestion),
        user: currentUser || 'guest',
        createdAt: new Date().toISOString(),
        messages: []
    };
    currentChat.id = await dbAddChat(currentChat);
}

async function saveMessageToCurrentChat(role, content) {
    if (!currentChat) return;
    currentChat.messages.push({
        role,
        content,
        time: new Date().toISOString()
    });
    await dbUpdateChat(currentChat);
}

// ================= Переключение панелей =================
menuItems.forEach(item => {
    item.addEventListener('click', () => {
        menuItems.forEach(i => i.classList.remove('active'));
        item.classList.add('active');

        const target = item.dataset.panel;
        panels.forEach(p => p.classList.remove('active'));
        document.getElementById('panel-' + target).classList.add('active');

        if (target === 'history') renderHistory();
    });
});

// ================= Чат =================
function addMessage(text, isUser, noTime = false) {
    const wrapper = document.createElement('div');
    wrapper.className = 'message ' + (isUser ? 'user' : 'assistant');

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = isUser ? text : formatReply(text);

    if (showMessageTime && !noTime) {
        const timeEl = document.createElement('div');
        timeEl.className = 'msg-time';
        timeEl.textContent = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        bubble.appendChild(timeEl);
    }

    wrapper.appendChild(bubble);
    history.appendChild(wrapper);
    history.scrollTop = history.scrollHeight;
}

btn.addEventListener('click', async () => {
    if (isGenerating) return;

    const question = input.value.trim();
    if (!question) return;

    addMessage(question, true);
    input.value = '';

    if (isOfftopicQuestion(question)) {
        const reply = 'Я отвечаю только на учебные вопросы по информатике, математике и физике.';
        addMessage(reply, false);
        await ensureChatStarted(question);
        await saveMessageToCurrentChat('user', question);
        await saveMessageToCurrentChat('assistant', reply);
        return;
    }

    await ensureChatStarted(question);
    await saveMessageToCurrentChat('user', question);

    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'message assistant';
    loadingDiv.innerHTML = '<div class="bubble">Думаю...</div>';
    history.appendChild(loadingDiv);
    history.scrollTop = history.scrollHeight;

    try {
        const reply = await askWebLLM(question);
        loadingDiv.remove();
        addMessage(reply, false);
        await saveMessageToCurrentChat('assistant', reply);
    } catch (err) {
        loadingDiv.remove();
        addMessage('Ошибка WebLLM: ' + err.message, false);
        console.error(err);
    }
});

input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') btn.click();
});

// ================= Новый чат =================
document.querySelector('[data-panel="chat"]').addEventListener('click', () => {
    currentChat = null;
    history.innerHTML = '';
    messages = [{ role: 'system', content: SYSTEM_PROMPT }];
    addMessage(WELCOME_TEXT, false, true);
});

// ================= История =================
async function renderHistory() {
    const allChats = await dbGetAllChats();
    const chats = allChats.filter(c => (c.user || 'guest') === (currentUser || 'guest'));

    historyList.innerHTML = '';

    if (chats.length === 0) {
        historyList.innerHTML = '<p class="empty-note">Пока чатов нет.</p>';
        return;
    }

    chats.slice().reverse().forEach(chat => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.style.cursor = 'pointer';

        const msgCount = chat.messages ? chat.messages.length : 0;

        div.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                <div><span class="role">Чат:</span>${chat.title}</div>
                <button class="delete-chat-btn" data-id="${chat.id}" style="background:#dc2626; color:white; border:none; border-radius:6px; padding:4px 8px; cursor:pointer; font-size:12px; flex-shrink:0;">Удалить</button>
            </div>
            <div style="margin-top:6px; font-size:12px; color:#64748b;">${new Date(chat.createdAt).toLocaleString('ru-RU')} · сообщений: ${msgCount}</div>
        `;

        div.addEventListener('click', async (e) => {
            if (e.target.classList.contains('delete-chat-btn')) return;
            await openChatFromHistory(chat);
        });

        const delBtn = div.querySelector('.delete-chat-btn');
        delBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const ok = confirm(`Удалить чат «${chat.title}»? Это действие нельзя отменить.`);
            if (!ok) return;

            await dbDeleteChat(chat.id);

            if (currentChat && currentChat.id === chat.id) {
                currentChat = null;
            }

            renderHistory();
        });

        historyList.appendChild(div);
    });
}

async function openChatFromHistory(chat) {
    currentChat = chat;
    history.innerHTML = '';
    messages = [{ role: 'system', content: SYSTEM_PROMPT }];

    chat.messages.forEach(m => {
        addMessage(m.content, m.role === 'user');
        messages.push({ role: m.role, content: m.content });
    });

    menuItems.forEach(i => i.classList.remove('active'));
    document.querySelector('[data-panel="chat"]').classList.add('active');
    panels.forEach(p => p.classList.remove('active'));
    document.getElementById('panel-chat').classList.add('active');
}

clearHistoryBtn.addEventListener('click', async () => {
    const ok = confirm('Очистить всю историю чатов? Это действие нельзя отменить.');
    if (!ok) return;

    const allChats = await dbGetAllChats();
    const userChats = allChats.filter(c => (c.user || 'guest') === (currentUser || 'guest'));
    for (const chat of userChats) {
        await dbDeleteChat(chat.id);
    }

    currentChat = null;
    renderHistory();
});

// ================= Настройки интерфейса =================
function applySettings() {
    const theme = localStorage.getItem('ui_theme') || 'light';
    const fontSize = localStorage.getItem('ui_fontsize') || 'medium';
    const radius = localStorage.getItem('ui_radius') || 'rounded';
    const showTime = localStorage.getItem('ui_time') === 'true';
    const anim = localStorage.getItem('ui_anim') !== 'false';

    document.body.classList.remove('theme-light', 'theme-dark', 'theme-contrast');
    document.body.classList.add('theme-' + theme);

    document.body.classList.remove('font-small', 'font-medium', 'font-large');
    document.body.classList.add('font-' + fontSize);

    document.body.classList.remove('radius-rounded', 'radius-pill', 'radius-sharp');
    document.body.classList.add('radius-' + radius);

    if (anim) {
        document.body.classList.add('anim-on');
    } else {
        document.body.classList.remove('anim-on');
    }

    showMessageTime = showTime;
}

if (themeSelect) {
    themeSelect.value = localStorage.getItem('ui_theme') || 'light';
    fontSizeSelect.value = localStorage.getItem('ui_fontsize') || 'medium';
    radiusSelect.value = localStorage.getItem('ui_radius') || 'rounded';
    timeToggle.checked = localStorage.getItem('ui_time') === 'true';
    animToggle.checked = localStorage.getItem('ui_anim') !== 'false';

    applySettings();

    saveSettingsBtn.addEventListener('click', () => {
        localStorage.setItem('ui_theme', themeSelect.value);
        localStorage.setItem('ui_fontsize', fontSizeSelect.value);
        localStorage.setItem('ui_radius', radiusSelect.value);
        localStorage.setItem('ui_time', timeToggle.checked);
        localStorage.setItem('ui_anim', animToggle.checked);

        applySettings();

        settingsStatus.textContent = 'Настройки применены.';
        setTimeout(() => settingsStatus.textContent = '', 2000);
    });
}

// ================= Старт =================
openDB().then(() => {
    console.log('IndexedDB готова');
    updateUserUI();
    applySettings();
    if (currentUser) {
        resetChatUI();
    }
}).catch(err => {
    console.error('Ошибка IndexedDB:', err);
});
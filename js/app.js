/* ============================================================
   app.js — 你画我猜 · 主应用逻辑
   词库、页面路由、游戏流程、画廊管理
   ============================================================ */

/* ============================================================
   1. 词库
   ============================================================ */
const WORD_BANK = {
    animal: {
        easy:   ['猫', '狗', '鱼', '鸟', '兔', '鸡', '鸭', '牛', '羊', '马', '猪', '鼠', '虫', '蛙', '蜂', '龟', '龙', '蛇', '鹿', '熊'],
        medium: ['熊猫', '老虎', '狮子', '长颈鹿', '大象', '孔雀', '海豚', '企鹅', '蜗牛', '蝴蝶', '螃蟹', '刺猬', '松鼠', '鹦鹉', '老鹰', '鲨鱼', '鲸鱼', '骆驼', '斑马', '袋鼠'],
        hard:   ['变色龙', '啄木鸟', '萤火虫', '猫头鹰', '北极熊', '树袋熊', '火烈鸟', '独角兽', '食蚁兽', '穿山甲']
    },
    food: {
        easy:   ['苹果', '香蕉', '西瓜', '蛋', '米', '面', '茶', '糖', '盐', '冰', '奶', '蜜', '豆', '瓜', '枣', '梨', '桃', '橘', '莓', '虾'],
        medium: ['冰淇淋', '巧克力', '汉堡包', '三明治', '寿司', '披萨', '蛋糕', '月饼', '饺子', '粽子', '火锅', '面条', '包子', '油条', '豆浆', '麻辣烫', '烧烤', '糖葫芦', '棉花糖', '棒棒糖'],
        hard:   ['提拉米苏', '佛跳墙', '北京烤鸭', '东坡肉', '宫保鸡丁', '意大利面', '马卡龙', '牛油果', '榴莲酥', '珍珠奶茶']
    },
    object: {
        easy:   ['书', '笔', '纸', '伞', '灯', '钟', '镜', '锁', '扇', '杯', '碗', '盘', '瓶', '盒', '袋', '帽', '鞋', '袜', '戒', '梳'],
        medium: ['手机', '电脑', '眼镜', '钥匙', '闹钟', '花瓶', '灯笼', '雨伞', '吉他', '钢琴', '相机', '望远镜', '指南针', '地球仪', '地图', '信封', '蜡烛', '枕头', '毛巾', '风筝'],
        hard:   ['留声机', '打字机', '缝纫机', '望远镜', '显微镜', '降落伞', '万花筒', '八音盒', '水晶球', '沙漏']
    },
    action: {
        easy:   ['跑', '跳', '走', '坐', '站', '飞', '游', '唱', '笑', '哭', '吃', '喝', '睡', '看', '听', '写', '画', '踢', '打', '抱'],
        medium: ['跳舞', '游泳', '滑雪', '钓鱼', '骑车', '划船', '登山', '野餐', '摄影', '弹琴', '画画', '读书', '写信', '潜水', '冲浪', '打伞', '跳绳', '踢毽子', '放风筝', '荡秋千'],
        hard:   ['蹦极', '攀岩', '跳伞', '魔术', '杂技', '烹饪', '插花', '陶艺', '雕刻', '刺绣']
    }
};

/* ============================================================
   2. 状态管理
   ============================================================ */
const STATE = {
    drawTime: 90,
    category: 'mixed',
    hintCount: 1,
    difficulty: 'easy',
    currentWord: '',
    currentCategory: '',
    hintsUsed: 0,
    timeLeft: 0,
    timerInterval: null,
    isPlaying: false,
    gameCanvas: null,
    fdCanvas: null,
    savedDrawingData: null,
    savedComment: '',
    canvasReady: false,
    fdCanvasReady: false,
};

/* ============================================================
   3. 页面路由（含 Canvas 尺寸自适应）
   ============================================================ */
function showPage(pageId) {
    console.log("showPage:", pageId);
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const target = document.getElementById('page-' + pageId);
    if (target) {
        target.classList.add('active');
        window.scrollTo(0, 0);
    } else {
        console.warn("Page not found: page-" + pageId);
    }
    // Canvas 自适应
    if (pageId === 'game-play' && STATE.gameCanvas) {
        requestAnimationFrame(() => { STATE.gameCanvas.resize(); });
    }
    if (pageId === 'freedraw' && STATE.fdCanvas) {
        requestAnimationFrame(() => { STATE.fdCanvas.resize(); });
    }
    if (pageId === 'home') { stopTimer(); STATE.isPlaying = false; }
    if (pageId === 'gallery') { renderGallery(); }
}

/* ============================================================
   4. Toast / Confirm 弹窗
   ============================================================ */
function showToast(text, duration) {
    const modal = document.getElementById('modal-toast');
    if (!modal) return;
    document.getElementById('toast-text').textContent = text;
    modal.classList.remove('hidden');
    clearTimeout(modal._toastTimer);
    modal._toastTimer = setTimeout(() => modal.classList.add('hidden'), duration || 1800);
}

function showConfirm(text) {
    return new Promise((resolve) => {
        const modal = document.getElementById('modal-confirm');
        if (!modal) { resolve(false); return; }
        document.getElementById('confirm-text').textContent = text;
        modal.classList.remove('hidden');
        const yes = document.getElementById('confirm-yes');
        const no = document.getElementById('confirm-no');
        const cleanup = () => {
            modal.classList.add('hidden');
            yes.removeEventListener('click', onYes);
            no.removeEventListener('click', onNo);
        };
        const onYes = () => { cleanup(); resolve(true); };
        const onNo  = () => { cleanup(); resolve(false); };
        yes.addEventListener('click', onYes);
        no.addEventListener('click', onNo);
    });
}

/* ============================================================
   5. 计时器
   ============================================================ */
function startTimer(seconds, onTick, onEnd) {
    stopTimer();
    STATE.timeLeft = seconds;
    STATE.timerInterval = setInterval(() => {
        STATE.timeLeft--;
        if (onTick) onTick(STATE.timeLeft);
        if (STATE.timeLeft <= 0) {
            stopTimer();
            if (onEnd) onEnd();
        }
    }, 1000);
}

function stopTimer() {
    if (STATE.timerInterval) {
        clearInterval(STATE.timerInterval);
        STATE.timerInterval = null;
    }
}

/* ============================================================
   6. 词语抽取
   ============================================================ */
function pickWord(category, difficulty) {
    let pool = [];
    if (category === 'mixed') {
        const cats = ['animal', 'food', 'object', 'action'];
        cats.forEach(c => {
            const words = WORD_BANK[c][difficulty] || [];
            pool = pool.concat(words);
        });
    } else {
        pool = WORD_BANK[category]?.[difficulty] || [];
    }
    if (pool.length === 0) {
        pool = ['猫', '狗', '鱼', '鸟', '花', '树', '山', '云', '月', '星'];
    }
    const idx = Math.floor(Math.random() * pool.length);
    const word = pool[idx];
    let actualCat = category;
    if (category === 'mixed') {
        for (const c of ['animal', 'food', 'object', 'action']) {
            if ((WORD_BANK[c][difficulty] || []).includes(word)) {
                actualCat = c;
                break;
            }
        }
    }
    return { word, category: actualCat };
}

/* ============================================================
   7. 画廊
   ============================================================ */
const GALLERY_KEY = 'drawguess_gallery';

function getGallery() {
    try {
        return JSON.parse(localStorage.getItem(GALLERY_KEY)) || [];
    } catch { return []; }
}

function saveToGallery(dataUrl, word, comment) {
    try {
        const gallery = getGallery();
        const entry = {
            id: Date.now() + '_' + Math.random().toString(36).slice(2, 8),
            dataUrl,
            word,
            comment: comment || '',
            date: new Date().toLocaleString('zh-CN'),
            timestamp: Date.now()
        };
        gallery.unshift(entry);
        localStorage.setItem(GALLERY_KEY, JSON.stringify(gallery));
        return entry;
    } catch (e) {
        showToast('存储空间不足，请删除一些旧画作');
        return null;
    }
}

function deleteFromGallery(id) {
    const gallery = getGallery().filter(e => e.id !== id);
    localStorage.setItem(GALLERY_KEY, JSON.stringify(gallery));
}

function clearGallery() {
    localStorage.removeItem(GALLERY_KEY);
}

/* ============================================================
   8. 渲染画廊
   ============================================================ */
function renderGallery() {
    const grid = document.getElementById('gallery-grid');
    const count = document.getElementById('gallery-count');
    if (!grid) return;
    const items = getGallery();
    count.textContent = items.length;
    if (items.length === 0) {
        grid.innerHTML = '<div class="gallery-empty"><span class="empty-icon">🖼️</span>还没有画作呢，快去创作吧！</div>';
        return;
    }
    grid.innerHTML = items.map(item => `
        <div class="gallery-item" data-id="${item.id}">
            <img src="${item.dataUrl}" alt="${item.word}" loading="lazy" />
            <div class="gallery-item-overlay">
                <span>${item.word || '自由创作'}</span>
                <span>${item.date || ''}</span>
            </div>
        </div>
    `).join('');
}

/* ============================================================
   9. 绑定工具按钮与画板实例
   ============================================================ */
function initToolControls(drawing, pageId) {
    const page = document.getElementById(pageId);
    if (!page) { console.warn("Tool controls page not found:", pageId); return; }

    const colorPicker = page.querySelector('.color-picker-wrap input[type="color"]');
    const presets = page.querySelector('.color-presets');
    const brushSize = page.querySelector('.size-slider');
    const undoBtn = page.querySelector('[id$="undo"]');
    const clearBtn = page.querySelector('[id$="clear"]');

    if (!colorPicker || !presets) return;

    // 颜色预设
    presets.querySelectorAll('.color-swatch').forEach(el => {
        el.addEventListener('click', () => {
            presets.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
            el.classList.add('active');
            drawing.setColor(el.dataset.color);
            colorPicker.value = el.dataset.color;
        });
    });

    // 自定义颜色
    colorPicker.addEventListener('input', () => {
        presets.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
        drawing.setColor(colorPicker.value);
    });

    // 画笔粗细
    brushSize?.addEventListener('input', () => {
        drawing.setBrushSize(parseInt(brushSize.value));
    });

    // 画笔/橡皮擦切换
    page.querySelectorAll('.btn-tool[data-tool]').forEach(btn => {
        btn.addEventListener('click', () => {
            const group = btn.closest('.tool-group');
            if (group) {
                group.querySelectorAll('.btn-tool[data-tool]').forEach(b => b.classList.remove('active'));
            }
            btn.classList.add('active');
            drawing.setTool(btn.dataset.tool);
        });
    });

    // 撤销
    undoBtn?.addEventListener('click', () => drawing.undo());

    // 清空
    clearBtn?.addEventListener('click', () => {
        showConfirm('确定要清空画布吗？').then(ok => { if (ok) drawing.clear(); });
    });
}

/* ============================================================
   10. 初始化画板
   ============================================================ */
function initGameCanvas() {
    const canvas = document.getElementById('draw-canvas');
    if (!canvas || STATE.canvasReady) return;
    try {
        const dc = new DrawingCanvas(canvas);
        STATE.gameCanvas = dc;
        STATE.canvasReady = true;
        initToolControls(dc, 'page-game-play');
        console.log("Game canvas initialized");
    } catch (e) {
        console.error("Failed to init game canvas:", e);
    }
}

function initFreeDrawCanvas() {
    const canvas = document.getElementById('fd-canvas');
    if (!canvas || STATE.fdCanvasReady) return;
    try {
        const dc = new DrawingCanvas(canvas);
        STATE.fdCanvas = dc;
        STATE.fdCanvasReady = true;
        initToolControls(dc, 'page-freedraw');
        console.log("FreeDraw canvas initialized");
    } catch (e) {
        console.error("Failed to init freedraw canvas:", e);
    }
}

/* ============================================================
   11. 游戏流程
   ============================================================ */
function startNewGame() {
    console.log("Starting new game...");

    // 确保画板已初始化
    if (!STATE.canvasReady) initGameCanvas();
    if (!STATE.gameCanvas) {
        showToast('画板初始化失败，请刷新页面重试');
        return;
    }

    const activeTime = document.querySelector('.btn-chip[data-time].active');
    const activeCat = document.querySelector('.btn-chip[data-cat].active');
    const activeHint = document.querySelector('.btn-chip[data-hint].active');
    const activeDiff = document.querySelector('.btn-chip[data-diff].active');

    STATE.drawTime = parseInt(activeTime?.dataset.time || '90');
    STATE.category = activeCat?.dataset.cat || 'mixed';
    STATE.hintCount = parseInt(activeHint?.dataset.hint || '1');
    STATE.difficulty = activeDiff?.dataset.diff || 'easy';

    const { word, category } = pickWord(STATE.category, STATE.difficulty);
    STATE.currentWord = word;
    STATE.currentCategory = category;
    STATE.hintsUsed = 0;
    STATE.savedDrawingData = null;

    // 清空并重置画布
    STATE.gameCanvas.clear();
    STATE.gameCanvas.setColor('#2c2c2c');
    STATE.gameCanvas.setBrushSize(6);

    // 更新 UI
    const wordEl = document.getElementById('word-display');
    if (wordEl) wordEl.textContent = word;
    updateHintUI();

    const timerEl = document.getElementById('timer-display');
    if (timerEl) timerEl.textContent = STATE.drawTime;

    startTimer(STATE.drawTime, (left) => {
        const el = document.getElementById('timer-display');
        if (el) {
            el.textContent = left;
            el.classList.toggle('warning', left <= 10);
        }
    }, () => { revealAnswer(); });

    STATE.isPlaying = true;
    showPage('game-play');
}

function updateHintUI() {
    const el = document.getElementById('hint-count');
    if (el) el.textContent = STATE.hintsUsed + '/' + STATE.hintCount;
}

function useHint() {
    if (STATE.hintsUsed >= STATE.hintCount) {
        showToast('💡 提示次数已用完！');
        return;
    }
    STATE.hintsUsed++;
    updateHintUI();
    const chars = STATE.currentWord.split('');
    const display = chars.map((c, i) => (i < STATE.hintsUsed) ? c : '＿').join(' ');
    showToast('💡 提示: ' + display);
}

function revealAnswer() {
    if (!STATE.isPlaying) return;
    STATE.isPlaying = false;
    stopTimer();

    if (STATE.gameCanvas) {
        STATE.savedDrawingData = STATE.gameCanvas.toDataURL();
        const rCanvas = document.getElementById('reveal-canvas');
        if (rCanvas) {
            const rCtx = rCanvas.getContext('2d');
            const parent = rCanvas.parentElement;
            const dpr = window.devicePixelRatio || 1;
            const w = parent.clientWidth || 400;
            const h = parent.clientHeight || 300;
            rCanvas.width = w * dpr;
            rCanvas.height = h * dpr;
            rCanvas.style.width = w + 'px';
            rCanvas.style.height = h + 'px';
            rCtx.scale(dpr, dpr);
            const img = new Image();
            img.onload = () => { rCtx.drawImage(img, 0, 0, w, h); };
            img.src = STATE.savedDrawingData;
        }
    }

    const rw = document.getElementById('reveal-word');
    if (rw) rw.textContent = STATE.currentWord;
    const rc = document.getElementById('reveal-comment');
    if (rc) rc.value = '';
    STATE.savedComment = '';
    showPage('reveal');
}

function saveCurrentDrawing() {
    if (!STATE.savedDrawingData) return;
    const comment = document.getElementById('reveal-comment')?.value.trim() || '';
    STATE.savedComment = comment;
    const entry = saveToGallery(STATE.savedDrawingData, STATE.currentWord, comment);
    if (entry) showToast('✅ 画作已保存到展览馆！');
}

function nextRound() {
    STATE.savedDrawingData = null;
    startNewGame();
}

/* ============================================================
   12. 自由绘画保存
   ============================================================ */
function saveFreeDraw() {
    if (!STATE.fdCanvasReady) initFreeDrawCanvas();
    if (!STATE.fdCanvas) {
        showToast('画板初始化失败');
        return;
    }
    const dataUrl = STATE.fdCanvas.toDataURL();
    const entry = saveToGallery(dataUrl, '自由创作', '');
    if (entry) showToast('✅ 画作已保存到展览馆！');
}

/* ============================================================
   13. 模态预览
   ============================================================ */
function openPreview(item) {
    const modal = document.getElementById('modal-preview');
    if (!modal) return;
    document.getElementById('prem-image').src = item.dataUrl;
    document.getElementById('prem-title').textContent = (item.word || '自由创作') + ' · ' + (item.date || '');
    const commentEl = document.getElementById('prem-comment');
    if (item.comment) {
        commentEl.textContent = '✎ ' + item.comment;
        commentEl.style.display = 'block';
    } else {
        commentEl.style.display = 'none';
    }

    // 下载
    const dlBtn = document.getElementById('prem-download');
    const newDl = dlBtn.cloneNode(true);
    dlBtn.parentNode.replaceChild(newDl, dlBtn);
    newDl.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = item.dataUrl;
        a.download = 'drawguess_' + (item.word || 'art') + '_' + item.id + '.png';
        a.click();
        showToast('📥 画作已下载');
    });

    // 删除
    const delBtn2 = document.getElementById('prem-delete');
    const newDel = delBtn2.cloneNode(true);
    delBtn2.parentNode.replaceChild(newDel, delBtn2);
    newDel.addEventListener('click', async () => {
        const ok = await showConfirm('确定要删除这幅画作吗？');
        if (ok) {
            deleteFromGallery(item.id);
            renderGallery();
            modal.classList.add('hidden');
            showToast('🗑️ 画作已删除');
        }
    });

    modal.classList.remove('hidden');
}

/* ============================================================
   14. DOM Ready
   ============================================================ */
document.addEventListener('DOMContentLoaded', function() {
    console.log("DOM ready – initializing app");

    // 页面路由
    document.querySelectorAll('[data-page]').forEach(function(el) {
        el.addEventListener('click', function(e) {
            var page = el.getAttribute('data-page');
            console.log("Navigate to:", page);
            if (page === 'game-play') {
                startNewGame();
                return;
            }
            if (page === 'home') {
                stopTimer();
                STATE.isPlaying = false;
            }
            showPage(page);
        });
    });

    // 设置页：按钮组切换
    document.querySelectorAll('.btn-chip').forEach(function(btn) {
        btn.addEventListener('click', function() {
            var parent = btn.parentElement;
            if (parent) {
                parent.querySelectorAll('.btn-chip').forEach(function(b) {
                    b.classList.remove('active');
                });
            }
            btn.classList.add('active');
        });
    });

    // 游戏控制
    var hintBtn = document.getElementById('btn-hint');
    if (hintBtn) hintBtn.addEventListener('click', useHint);

    var revealBtn = document.getElementById('btn-reveal');
    if (revealBtn) revealBtn.addEventListener('click', revealAnswer);

    var saveBtn = document.getElementById('btn-save-drawing');
    if (saveBtn) saveBtn.addEventListener('click', saveCurrentDrawing);

    var nextBtn = document.getElementById('btn-next-round');
    if (nextBtn) nextBtn.addEventListener('click', nextRound);

    // 自由绘画保存
    var fdSave = document.getElementById('fd-save');
    if (fdSave) fdSave.addEventListener('click', saveFreeDraw);

    // 模态关闭
    document.querySelectorAll('.modal-overlay, #prem-close').forEach(function(el) {
        el.addEventListener('click', function(e) {
            if (e.target === e.currentTarget) {
                var m = e.target.closest('.modal');
                if (m) m.classList.add('hidden');
            }
        });
    });

    // 画廊：清空
    var delAll = document.getElementById('gallery-delete-all');
    if (delAll) {
        delAll.addEventListener('click', async function() {
            var items = getGallery();
            if (items.length === 0) { showToast('画廊已经空啦'); return; }
            var ok = await showConfirm('确定要清空全部 ' + items.length + ' 幅画作吗？此操作不可撤销！');
            if (ok) { clearGallery(); renderGallery(); showToast('🗑️ 画廊已清空'); }
        });
    }

    // 画廊：点击预览（事件委托）
    var grid = document.getElementById('gallery-grid');
    if (grid) {
        grid.addEventListener('click', function(e) {
            var item = e.target.closest('.gallery-item');
            if (!item) return;
            var entry = getGallery().find(function(g) { return g.id === item.dataset.id; });
            if (entry) openPreview(entry);
        });
    }

    // 初始化画板（延迟到页面完全渲染后）
    setTimeout(function() {
        initGameCanvas();
        initFreeDrawCanvas();
        renderGallery();
    }, 200);

    // 窗口 resize
    var resizeTimer;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function() {
            if (STATE.gameCanvas) STATE.gameCanvas.resize();
            if (STATE.fdCanvas) STATE.fdCanvas.resize();
        }, 200);
    });

    // Ctrl+Z 撤销
    document.addEventListener('keydown', function(e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
            e.preventDefault();
            var activeId = document.querySelector('.page.active')?.id;
            if (activeId === 'page-game-play' && STATE.gameCanvas) STATE.gameCanvas.undo();
            else if (activeId === 'page-freedraw' && STATE.fdCanvas) STATE.fdCanvas.undo();
        }
    });

    console.log("App initialized successfully");
});

/* ============================================================
   drawing.js – Canvas 绘画引擎
   支持画笔、橡皮擦、颜色、粗细、撤销、清空
   ============================================================ */

class DrawingCanvas {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {object} opts
     */
    constructor(canvas, opts = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.color = opts.color || '#2c2c2c';
        this.brushSize = opts.brushSize || 6;
        this.tool = opts.tool || 'brush';   // 'brush' | 'eraser'
        this.maxUndo = opts.maxUndo || 30;

        this._drawing = false;
        this._lastX = 0;
        this._lastY = 0;
        this._undoStack = [];
        this._redoStack = [];
        this._initResizeObserver = null;

        this._setupCanvas();
        this._bindEvents();
    }

    /* ---- 尺寸适配 ---- */
    _setupCanvas() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const w = rect.width || this.canvas.parentElement.clientWidth || 600;
        const h = rect.height || this.canvas.parentElement.clientHeight || 400;
        this.canvas.width = w * dpr;
        this.canvas.height = h * dpr;
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.ctx.scale(dpr, dpr);
        this._w = w;
        this._h = h;
        this._dpr = dpr;

        // default white bg
        this.ctx.fillStyle = '#fffef7';
        this.ctx.fillRect(0, 0, w, h);
        this._saveState();
    }

    resize() {
        // Save current image before resize
        const oldData = this.canvas.toDataURL();
        this._setupCanvas();
        const img = new Image();
        img.onload = () => {
            this.ctx.drawImage(img, 0, 0, this._w, this._h);
            this._saveState();
        };
        img.src = oldData;
    }

    /* ---- 事件绑定 ---- */
    _bindEvents() {
        const c = this.canvas;

        const getPos = (e) => {
            if (e.touches && e.touches.length > 0) {
                return { x: e.touches[0].clientX, y: e.touches[0].clientY };
            }
            const rect = c.getBoundingClientRect();
            return { x: e.clientX - rect.left, y: e.clientY - rect.top };
        };

        const onStart = (e) => {
            e.preventDefault();
            const pos = getPos(e);
            this._drawing = true;
            this._lastX = pos.x;
            this._lastY = pos.y;
            // draw a dot
            this.ctx.beginPath();
            this.ctx.arc(pos.x, pos.y, (this.tool === 'eraser' ? this.brushSize * 0.6 : this.brushSize) / 2, 0, Math.PI * 2);
            if (this.tool === 'eraser') {
                this.ctx.fillStyle = '#fffef7';
            } else {
                this.ctx.fillStyle = this.color;
            }
            this.ctx.fill();
        };

        const onMove = (e) => {
            e.preventDefault();
            if (!this._drawing) return;
            const pos = getPos(e);
            this.ctx.beginPath();
            this.ctx.moveTo(this._lastX, this._lastY);
            this.ctx.lineTo(pos.x, pos.y);
            this.ctx.lineCap = 'round';
            this.ctx.lineJoin = 'round';
            if (this.tool === 'eraser') {
                this.ctx.strokeStyle = '#fffef7';
                this.ctx.lineWidth = this.brushSize * 1.2;
            } else {
                this.ctx.strokeStyle = this.color;
                this.ctx.lineWidth = this.brushSize;
            }
            this.ctx.stroke();
            this._lastX = pos.x;
            this._lastY = pos.y;
        };

        const onEnd = (e) => {
            if (this._drawing) {
                this._drawing = false;
                this._saveState();
            }
        };

        // Mouse
        c.addEventListener('mousedown', onStart);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onEnd);

        // Touch
        c.addEventListener('touchstart', onStart, { passive: false });
        window.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('touchend', onEnd);

        // Cleanup reference for external use
        this._cleanup = () => {
            c.removeEventListener('mousedown', onStart);
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onEnd);
            c.removeEventListener('touchstart', onStart);
            window.removeEventListener('touchmove', onMove);
            window.removeEventListener('touchend', onEnd);
        };
    }

    /* ---- 撤销栈 ---- */
    _saveState() {
        this._undoStack.push(this.canvas.toDataURL());
        if (this._undoStack.length > this.maxUndo) {
            this._undoStack.shift();
        }
        this._redoStack = [];
    }

    undo() {
        if (this._undoStack.length <= 1) return;
        this._redoStack.push(this._undoStack.pop());
        this._loadState(this._undoStack[this._undoStack.length - 1]);
    }

    _loadState(dataUrl) {
        const img = new Image();
        img.onload = () => {
            this.ctx.fillStyle = '#fffef7';
            this.ctx.fillRect(0, 0, this._w, this._h);
            this.ctx.drawImage(img, 0, 0, this._w, this._h);
        };
        img.src = dataUrl;
    }

    /* ---- 清空 ---- */
    clear() {
        this.ctx.fillStyle = '#fffef7';
        this.ctx.fillRect(0, 0, this._w, this._h);
        this._saveState();
    }

    /* ---- 设置 ---- */
    setColor(color) {
        this.color = color;
        this.tool = 'brush';
    }
    setBrushSize(size) {
        this.brushSize = Math.max(1, Math.min(80, size));
    }
    setTool(tool) {
        this.tool = tool;
    }

    /* ---- 导出 ---- */
    toDataURL(type = 'image/png', quality = 0.95) {
        return this.canvas.toDataURL(type, quality);
    }

    /* ---- 清理 ---- */
    destroy() {
        if (this._cleanup) this._cleanup();
        if (this._initResizeObserver) this._initResizeObserver.disconnect();
    }
}

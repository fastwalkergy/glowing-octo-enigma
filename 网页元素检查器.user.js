// ==UserScript==
// @name         网页元素检查器
// @namespace    https://gyxs.dpdns.org/
// @version      2.1.1
// @description  F12 风格元素拾取器，识别链接、图片、资源和 DOM 信息
// @author       GYXS
// @match        *://*/*
// @grant        GM_setClipboard
// @require      https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js
// @run-at       document-idle
// ==/UserScript==

(() => {
    'use strict';
    if (window.top !== window.self) return;
    if (document.getElementById('gyxs-inspector-host')) return;

    const host = document.createElement('div');
    host.id = 'gyxs-inspector-host';
    Object.assign(host.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '2147483647',
        pointerEvents: 'none'
    });
    document.documentElement.appendChild(host);

    const root = host.attachShadow({ mode: 'open' });

    const cssText = `
        * { box-sizing:border-box; }
        .hidden { display:none !important; }
        .show-block { display:block !important; }
        .show-flex { display:flex !important; }
        .tag-title { font-weight:700; }
        .qr-copy-btn { margin-top:8px; }

        #panel {
            position:fixed;top:0;right:0;width:390px;height:100vh;
            max-height:100vh;background:#fff;color:#242424;
            box-shadow:-5px 0 25px #0002;border-left:1px solid #e5e5e5;
            font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;
            display:flex;flex-direction:column;pointer-events:auto;
            transform:translateX(0);transition:transform .2s ease;
        }
        #panel.closed { transform:translateX(100%); }
        #header {
            height:54px;min-height:54px;padding:0 16px;
            display:flex;align-items:center;justify-content:space-between;
            border-bottom:1px solid #eee;font-size:15px;font-weight:650;
            cursor:move;user-select:none;
        }
        #header button {font-size:20px;color:#777;padding:4px 8px;}
        button {
            border:0;border-radius:7px;padding:9px 12px;
            background:#1677ff;color:white;font-size:12px;
            cursor:pointer;font-weight:500;
        }
        button:hover {filter:brightness(.94);}
        button:active {transform:scale(.98);}
        button.secondary {background:#f0f1f3;color:#333;}
        button.danger {background:#fff0f0;color:#d33;}
        #toolbar {padding:12px 14px;display:flex;gap:8px;border-bottom:1px solid #eee;}
        #toolbar button {flex:1;}
        #status {
            padding:10px 14px;background:#f7f9fc;color:#666;
            font-size:12px;border-bottom:1px solid #eee;
        }
        #content {overflow:auto;flex:1;padding:14px;}
        #result {display:none;}
        .section {margin-bottom:17px;}
        .section-title {
            font-size:12px;font-weight:700;color:#555;
            margin-bottom:8px;display:flex;align-items:center;
            justify-content:space-between;
        }
        .info {
            background:#f6f7f9;border-radius:8px;padding:10px;
            overflow-wrap:anywhere;margin-bottom:7px;
        }
        .muted {color:#888;font-size:11px;}
        .blue {color:#1677ff;}
        .value {font-size:12px;overflow-wrap:anywhere;margin-top:4px;}
        .link {
            display:block;color:#1677ff;text-decoration:none;
            overflow-wrap:anywhere;font-size:12px;margin-top:5px;
        }
        .link:hover {text-decoration:underline;}
        textarea {
            width:100%;height:220px;resize:vertical;
            border:1px solid #ddd;border-radius:8px;padding:10px;
            font:11px/1.5 Consolas,monospace;color:#333;
            background:#fff;outline:none;
        }
        textarea:focus {border-color:#1677ff;}
        #actions {
            display:grid;grid-template-columns:1fr 1fr;
            gap:8px;margin-top:9px;
        }
        #tab {
            position:fixed;top:150px;right:0;width:37px;height:90px;
            border-radius:9px 0 0 9px;background:#1677ff;color:white;
            display:none;align-items:center;justify-content:center;
            writing-mode:vertical-rl;letter-spacing:2px;
            cursor:pointer;pointer-events:auto;
            box-shadow:0 2px 10px #0002;font-size:13px;
        }
        #highlight {
            position:fixed;pointer-events:none;display:none;
            border:2px solid #1685ff;background:#1685ff25;
            box-shadow:0 0 0 99999px #00000005;
        }
        #tooltip {
            position:fixed;pointer-events:none;display:none;
            background:#202124;color:white;padding:7px 10px;
            border-radius:5px;font:12px/1.5 Consolas,monospace;
            max-width:350px;overflow-wrap:anywhere;
            box-shadow:0 3px 12px #0003;white-space:pre-wrap;
        }
        .badge {
            display:inline-block;background:#eaf2ff;color:#1677ff;
            border-radius:4px;padding:2px 6px;font-size:10px;
        }
        #empty {color:#999;text-align:center;padding:35px 10px;}
        #footer {
            padding:10px 14px;border-top:1px solid #eee;
            color:#999;font-size:11px;
        }
        .qr-result {
            background:#f6f7f9;
            border-radius:8px;
            padding:10px;
            margin-bottom:8px;
            overflow-wrap:anywhere;
        }
        .qr-result a {
            display:block;
            color:#1677ff;
            margin-top:6px;
            word-break:break-all;
        }
        .qr-error {
            color:#999;
            font-size:12px;
        }
        .qr-success {
            color:#16834a;
            font-weight:600;
            font-size:12px;
        }
    `;

    if (typeof CSSStyleSheet !== 'undefined' && 'adoptedStyleSheets' in root) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(cssText);
        root.adoptedStyleSheets = [sheet];
    } else {
        const styleEl = document.createElement('style');
        styleEl.textContent = cssText;
        root.appendChild(styleEl);
    }

    const uiContainer = document.createElement('div');
    uiContainer.innerHTML = `
        <div id="panel">
            <div id="header">
                <span>⌖ GYXS 元素检查器</span>
                <button id="collapse" class="secondary">›</button>
            </div>
            <div id="toolbar">
                <button id="start">⌖ 选择页面元素</button>
                <button id="clear" class="secondary">清除</button>
            </div>
            <div id="status">准备就绪 · Ctrl + Shift + C 开始拾取</div>
            <div id="content">
                <div id="empty">点击「选择页面元素」开始检查网页</div>
                <div id="result">
                    <div class="section">
                        <div class="section-title">目标元素</div>
                        <div class="info">
                            <div id="tag" class="blue tag-title"></div>
                            <div id="selector" class="value"></div>
                            <div id="dimensions" class="muted"></div>
                        </div>
                    </div>
                    <div class="section">
                        <div class="section-title">📷 二维码识别 <span id="qr-count" class="badge">0</span></div>
                        <div id="qr-results">
                            <div class="muted">等待扫描...</div>
                        </div>
                    </div>
                    <div class="section">
                        <div class="section-title">🔗 关联链接 <span id="link-count" class="badge">0</span></div>
                        <div id="links"></div>
                    </div>
                    <div class="section">
                        <div class="section-title">🖼 图片资源 <span id="image-count" class="badge">0</span></div>
                        <div id="images"></div>
                    </div>
                    <div class="section">
                        <div class="section-title">📦 其他资源</div>
                        <div id="resources"></div>
                    </div>
                    <div class="section">
                        <div class="section-title">HTML / DOM 信息</div>
                        <textarea id="output" readonly spellcheck="false"></textarea>
                        <div id="actions">
                            <button id="copy-url">复制全部 URL</button>
                            <button id="copy-selector">复制 CSS Selector</button>
                            <button id="copy-html" class="secondary">复制 HTML</button>
                            <button id="copy-json" class="secondary">复制完整 JSON</button>
                            <button id="rescan" class="secondary">重新拾取</button>
                            <button id="copy-text" class="secondary">复制文本</button>
                        </div>
                    </div>
                </div>
            </div>
            <div id="footer">GYXS Inspector · ESC 退出拾取 · Ctrl + Shift + C 切换</div>
        </div>
        <div id="tab">元素检查器</div>
        <div id="highlight"></div>
        <div id="tooltip"></div>
    `;
    root.append(...uiContainer.childNodes);

    const $ = id => root.getElementById(id);
    let scanning = false;
    let scanData = null;
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    function setVisible(el, visible, mode = 'block') {
        el.classList.remove('hidden', 'show-block', 'show-flex');
        if (!visible) {
            el.classList.add('hidden');
            return;
        }
        el.classList.add(mode === 'flex' ? 'show-flex' : 'show-block');
    }

    function status(text) {
        $('status').textContent = text;
    }

    function isInspectorEvent(e) {
        return e.composedPath().includes(host);
    }

    function getElementAt(x, y) {
        let el = document.elementFromPoint(x, y);
        while (el?.shadowRoot) {
            const inner = el.shadowRoot.elementFromPoint(x, y);
            if (!inner || inner === el) break;
            el = inner;
        }
        return el;
    }

    function resolveUrl(value) {
        if (!value) return null;
        try {
            return new URL(value, document.baseURI).href;
        } catch {
            return value;
        }
    }

    function getSelector(el) {
        const rootNode = el.getRootNode();
        const parts = [];
        let node = el;

        while (node && node.nodeType === 1) {
            if (node.id) {
                const idSelector = '#' + CSS.escape(node.id);
                try {
                    if (rootNode.querySelectorAll(idSelector).length === 1) {
                        parts.unshift(idSelector);
                        break;
                    }
                } catch { }
            }

            let part = node.tagName.toLowerCase();

            if (node.classList.length) {
                part += [...node.classList].slice(0, 3)
                    .map(c => '.' + CSS.escape(c)).join('');
            }

            const siblings = [...(node.parentElement?.children || [])]
                .filter(s => s.tagName === node.tagName);

            if (siblings.length > 1) {
                part += ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')';
            }

            parts.unshift(part);

            try {
                if (rootNode.querySelectorAll(parts.join(' > ')).length === 1) {
                    return parts.join(' > ');
                }
            } catch { }

            node = node.parentElement;
        }

        return parts.join(' > ');
    }

    function getXPath(el) {
        const parts = [];
        let node = el;

        while (node && node.nodeType === 1) {
            if (node.id) {
                return '//*[@id="' + node.id.replace(/"/g, '\\"') + '"]' +
                    (parts.length ? '/' + parts.reverse().join('/') : '');
            }

            let index = 1;
            let sibling = node.previousElementSibling;

            while (sibling) {
                if (sibling.tagName === node.tagName) index++;
                sibling = sibling.previousElementSibling;
            }

            parts.push(node.tagName.toLowerCase() + '[' + index + ']');
            node = node.parentElement;
        }

        return '/' + parts.reverse().join('/');
    }

    function getInfo(el) {
        const rect = el.getBoundingClientRect();
        const css = getComputedStyle(el);
        const attributes = {};

        for (const attr of el.attributes) {
            attributes[attr.name] = attr.value;
        }

        const links = [];
        const addLink = (a, type) => {
            if (!a?.href || links.some(x => x.url === a.href)) return;
            links.push({
                type,
                text: (a.innerText || a.getAttribute('aria-label') || '').trim(),
                href: a.getAttribute('href'),
                url: a.href,
                target: a.target || '',
                rel: a.rel || '',
                download: a.download || ''
            });
        };

        addLink(el.closest('a[href]'), '最近的父级链接');
        if (el.matches('a[href]')) addLink(el, '自身链接');
        el.querySelectorAll('a[href]').forEach((a, i) => {
            if (i < 20) addLink(a, '内部链接');
        });

        const imageNodes = [
            ...(el.matches('img') ? [el] : []),
            ...el.querySelectorAll('img')
        ];

        const images = imageNodes.slice(0, 20).map(img => ({
            src: img.getAttribute('src'),
            currentSrc: img.currentSrc,
            dataSrc: img.getAttribute('data-src'),
            srcset: img.getAttribute('srcset'),
            alt: img.alt,
            title: img.title,
            width: img.naturalWidth,
            height: img.naturalHeight
        }));

        const resourceAttributes = [
            'href', 'src', 'poster', 'data-src', 'data-href',
            'data-original', 'data-url', 'action'
        ];

        const resources = [];

        for (const attr of resourceAttributes) {
            const value = el.getAttribute(attr);
            if (value) {
                resources.push({
                    attribute: attr,
                    value,
                    url: resolveUrl(value)
                });
            }
        }

        const ancestors = [];
        let parent = el.parentElement;

        while (parent && ancestors.length < 8) {
            ancestors.push({
                tag: parent.tagName.toLowerCase(),
                id: parent.id || '',
                className: typeof parent.className === 'string' ? parent.className : ''
            });
            parent = parent.parentElement;
        }

        const formEl = el.closest('form');
        const form = formEl ? {
            action: formEl.getAttribute('action'),
            url: formEl.action,
            method: formEl.method,
            enctype: formEl.enctype
        } : null;

        return {
            page: {
                url: location.href,
                title: document.title,
                baseURI: document.baseURI
            },
            element: {
                tagName: el.tagName.toLowerCase(),
                id: el.id || '',
                className: typeof el.className === 'string' ? el.className : '',
                text: (el.innerText || el.textContent || '').trim().slice(0, 5000),
                selector: getSelector(el),
                xpath: getXPath(el),
                attributes,
                rect: {
                    x: Math.round(rect.x),
                    y: Math.round(rect.y),
                    width: Math.round(rect.width),
                    height: Math.round(rect.height)
                },
                computedStyle: {
                    display: css.display,
                    position: css.position,
                    color: css.color,
                    backgroundColor: css.backgroundColor,
                    fontSize: css.fontSize,
                    fontWeight: css.fontWeight,
                    fontFamily: css.fontFamily,
                    margin: css.margin,
                    padding: css.padding,
                    border: css.border,
                    cursor: css.cursor,
                    overflow: css.overflow
                },
                accessibility: {
                    role: el.getAttribute('role') || '',
                    ariaLabel: el.getAttribute('aria-label') || '',
                    title: el.title || '',
                    tabIndex: el.tabIndex
                },
                outerHTML: el.outerHTML.slice(0, 20000)
            },
            links,
            images,
            resources,
            form,
            ancestors
        };
    }

    function startScan() {
        $('panel').classList.remove('closed');
        setVisible($('tab'), false);
        scanning = true;
        setVisible($('result'), false);
        setVisible($('empty'), true, 'block');
        $('start').textContent = '正在拾取...';
        setVisible($('highlight'), false);
        setVisible($('tooltip'), false);
        status('正在拾取 · 鼠标悬停定位，点击元素锁定，ESC 退出');
    }

    function stopScan() {
        scanning = false;
        $('start').textContent = '⌖ 选择页面元素';
        setVisible($('highlight'), false);
        setVisible($('tooltip'), false);
    }

    function onMove(e) {
        if (!scanning || isInspectorEvent(e)) return;

        const el = getElementAt(e.clientX, e.clientY);
        if (!el || el === document.documentElement || el === document.body) return;

        const rect = el.getBoundingClientRect();
        const highlight = $('highlight');

        setVisible(highlight, true, 'block');
        highlight.style.left = rect.left + 'px';
        highlight.style.top = rect.top + 'px';
        highlight.style.width = rect.width + 'px';
        highlight.style.height = rect.height + 'px';

        const tooltip = $('tooltip');
        const selector = getSelector(el);

        tooltip.textContent =
            `<${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}>\n` +
            `${rect.width.toFixed(0)} × ${rect.height.toFixed(0)}px\n${selector}`;

        setVisible(tooltip, true, 'block');
        tooltip.style.left = Math.max(5, Math.min(e.clientX + 15, innerWidth - 370)) + 'px';
        tooltip.style.top = Math.max(5, Math.min(e.clientY + 15, innerHeight - 100)) + 'px';
    }

    function addInfo(container, title, value) {
        const item = document.createElement('div');
        item.className = 'info';

        const label = document.createElement('div');
        label.className = 'muted';
        label.textContent = title;

        const content = document.createElement('div');
        content.className = 'value';
        content.textContent = value || '无';

        item.append(label, content);
        container.appendChild(item);
    }

    function addLink(container, item) {
        const box = document.createElement('div');
        box.className = 'info';

        const label = document.createElement('div');
        label.className = 'muted';
        label.textContent = item.type || item.attribute || '资源';

        const text = document.createElement('div');
        text.className = 'value';
        text.textContent = item.text || item.attribute || '资源地址';

        const a = document.createElement('a');
        a.className = 'link';
        a.textContent = item.url || item.href || '无 URL';

        if (item.url && /^https?:\/\//i.test(item.url)) {
            a.href = item.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
        }

        box.append(label, text, a);
        container.appendChild(box);
    }

    function render(data) {
        scanData = data;
        setVisible($('empty'), false);
        setVisible($('result'), true, 'block');

        $('tag').textContent = '<' + data.element.tagName + '>';
        $('selector').textContent = data.element.selector;
        $('dimensions').textContent =
            `${data.element.rect.width} × ${data.element.rect.height}px`;

        $('links').replaceChildren();
        $('images').replaceChildren();
        $('resources').replaceChildren();

        $('link-count').textContent = data.links.length;
        $('image-count').textContent = data.images.length;

        data.links.forEach(item => addLink($('links'), item));

        data.images.forEach(img => {
            const box = document.createElement('div');
            box.className = 'info';
            addInfo(box, '图片地址', img.currentSrc || img.src || img.dataSrc);
            addInfo(box, 'ALT', img.alt);
            addInfo(box, '图片尺寸', img.width + ' × ' + img.height);
            $('images').appendChild(box);
        });

        data.resources.forEach(item => addLink($('resources'), item));

        if (!data.links.length) addInfo($('links'), '链接', '没有找到关联链接');
        if (!data.images.length) addInfo($('images'), '图片', '没有找到图片');

        if (data.form) {
            addInfo($('resources'), '表单提交地址', data.form.url);
            addInfo($('resources'), '提交方式', data.form.method);
        }

        $('output').value = JSON.stringify(data, null, 2);

        const count = data.links.length + data.images.length + data.resources.length;
        status(`拾取成功 · ${data.element.tagName} · 共识别 ${count} 项资源`);
    }

    function onClick(e) {
        if (!scanning || isInspectorEvent(e)) return;

        const el = getElementAt(e.clientX, e.clientY);
        if (!el || el === document.documentElement || el === document.body) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const data = getInfo(el);
        stopScan();
        render(data);
        scanQRCodes(el);
    }

    function copy(value, message) {
        if (!value) {
            status('没有可复制的内容');
            return;
        }

        try {
            GM_setClipboard(value);
            status(message);
        } catch {
            navigator.clipboard.writeText(value)
                .then(() => status(message))
                .catch(() => status('复制失败'));
        }
    }

    function copyUrls() {
        if (!scanData) return;
        const urls = [
            ...scanData.links.map(x => x.url),
            ...scanData.images.flatMap(x => [x.currentSrc, x.src, x.dataSrc]),
            ...scanData.resources.map(x => x.url)
        ].filter(Boolean);

        copy([...new Set(urls)].join('\n'), '已复制所有 URL');
    }

    function onKeyDown(e) {
        if (e.key === 'Escape' && scanning) {
            stopScan();
            status('已取消拾取');
            return;
        }

        if (e.ctrlKey && e.shiftKey && e.code === 'KeyC' && !e.repeat) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (scanning) {
                stopScan();
                status('已退出拾取模式');
            } else {
                startScan();
            }
        }
    }

    function decodeImageSrc(imgSrc) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = img.naturalWidth || img.width;
                canvas.height = img.naturalHeight || img.height;
                if (canvas.width === 0 || canvas.height === 0) {
                    return reject(new Error('图片尺寸无效'));
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                try {
                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const code = jsQR(imageData.data, imageData.width, imageData.height);
                    if (code) {
                        resolve(code.data);
                    } else {
                        reject(new Error('未在图中检测到二维码'));
                    }
                } catch {
                    reject(new Error('Canvas 跨域限制，无法读取像素'));
                }
            };
            img.onerror = () => reject(new Error('图片加载失败'));
            img.src = imgSrc;
        });
    }

    async function scanQRCodes(el) {
        const container = $('qr-results');
        container.replaceChildren();
        $('qr-count').textContent = '扫描中';

        const images = [
            ...(el.matches('img') ? [el] : []),
            ...el.querySelectorAll('img')
        ];

        const uniqueImages = [...new Map(
            images.map(img => [
                img.currentSrc || resolveUrl(img.getAttribute('src') || img.getAttribute('data-src')),
                img
            ])
        ).values()].filter(img =>
            img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src')
        );

        if (!uniqueImages.length) {
            addInfo(container, '扫描结果', '当前元素没有可扫描的图片');
            $('qr-count').textContent = '0';
            return;
        }

        let successCount = 0;

        for (const [index, img] of uniqueImages.entries()) {
            const src = img.currentSrc ||
                resolveUrl(img.getAttribute('src') || img.getAttribute('data-src'));

            const item = document.createElement('div');
            item.className = 'qr-result';

            const title = document.createElement('div');
            title.className = 'muted';
            title.textContent = `图片 ${index + 1} / ${uniqueImages.length}`;

            const imageUrl = document.createElement('div');
            imageUrl.className = 'muted';
            imageUrl.textContent = src;

            const result = document.createElement('div');
            result.className = 'qr-error';
            result.textContent = '正在识别...';

            item.append(title, imageUrl, result);
            container.appendChild(item);

            try {
                const code = await decodeImageSrc(src);
                successCount++;

                result.className = 'qr-success';
                result.textContent = '✓ 识别成功';

                const content = document.createElement('div');
                content.className = 'value';
                content.textContent = code;

                item.appendChild(content);

                try {
                    const url = new URL(code);
                    if (url.protocol === 'http:' || url.protocol === 'https:') {
                        const link = document.createElement('a');
                        link.href = url.href;
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                        link.textContent = '打开二维码链接 ↗';
                        item.appendChild(link);
                    }
                } catch { }

                const copyButton = document.createElement('button');
                copyButton.className = 'qr-copy-btn';
                copyButton.textContent = '复制二维码内容';
                copyButton.onclick = () => copy(code, '已复制二维码内容');
                item.appendChild(copyButton);

            } catch (error) {
                result.textContent = '✕ ' + error.message;
            }
        }

        $('qr-count').textContent = `${successCount}/${uniqueImages.length}`;
    }

    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);

    $('start').onclick = startScan;
    $('rescan').onclick = startScan;
    $('clear').onclick = () => {
        scanData = null;
        setVisible($('result'), false);
        setVisible($('empty'), true, 'block');
        status('结果已清除');
    };

    $('copy-url').onclick = copyUrls;
    $('copy-selector').onclick = () =>
        copy(scanData?.element.selector, '已复制 CSS Selector');
    $('copy-html').onclick = () =>
        copy(scanData?.element.outerHTML, '已复制 HTML');
    $('copy-json').onclick = () =>
        copy(scanData ? JSON.stringify(scanData, null, 2) : '', '已复制完整 JSON');
    $('copy-text').onclick = () =>
        copy(scanData?.element.text, '已复制元素文本');

    $('panel').classList.add('closed');
    setVisible($('tab'), true, 'flex');

    $('collapse').onclick = () => {
        $('panel').classList.add('closed');
        setVisible($('tab'), true, 'flex');
    };

    $('tab').onclick = () => {
        $('panel').classList.remove('closed');
        setVisible($('tab'), false);
    };

    $('header').addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        dragging = true;
        offsetX = e.clientX - $('panel').getBoundingClientRect().left;
        offsetY = e.clientY - $('panel').getBoundingClientRect().top;
        $('header').setPointerCapture(e.pointerId);
    });

    $('header').addEventListener('pointermove', e => {
        if (!dragging) return;
        const panel = $('panel');
        panel.style.right = 'auto';
        panel.style.left = Math.max(0, Math.min(innerWidth - 100, e.clientX - offsetX)) + 'px';
        panel.style.top = Math.max(0, Math.min(innerHeight - 100, e.clientY - offsetY)) + 'px';
    });

    $('header').addEventListener('pointerup', () => dragging = false);
    $('header').addEventListener('pointercancel', () => dragging = false);
})();
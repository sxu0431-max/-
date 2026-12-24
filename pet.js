/* ============================================================================
 *  pet.js —— 网页桌宠模块（纯原生 JS，无依赖）
 * ----------------------------------------------------------------------------
 *  对外只有四个东西：
 *    const pet = createPet(container, options);   // 创建
 *    pet.refresh();                               // 重新渲染（进度变了之后调）
 *    pet.say('随便说点什么');                       // 让它主动说话
 *    pet.destroy();                               // 销毁，移除所有 DOM 和事件
 *
 *  createPet(container, options)
 *    container  元素或选择器字符串，桌宠会挂进去
 *    options {
 *      title       气泡里的名字，默认「小助手」
 *      greeting    打开气泡时显示的默认话术
 *      image       桌宠贴图 URL；可以传函数 () => '新地址'，refresh 时重新取
 *      fallback    贴图加载失败时的替代文字（默认显示内置小图标）
 *      questions   [{ key: 'now', label: '我现在该干什么？' }, ...]
 *      getHint     (questionKey, clickCount) => string | Promise<string>
 *                  必须由外部传入；clickCount 是这个问题的第几次点击
 *      position    'right' | 'left'，默认 right（右下角）
 *      offset      距离边角的像素，默认 24
 *      openOnClick 点击桌宠是否展开气泡，默认 true
 *    }
 *
 *  样式全部挂在 .pet-root 下，不会污染页面其它元素。
 * ==========================================================================*/
(function (global) {
  'use strict';

  var STYLE_ID = 'pet-module-styles';
  var seq = 0;
  var live = 0;

  /* 贴图缺失时的内置小图标（内联 SVG，不额外请求文件） */
  var FALLBACK_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
      '<ellipse cx="60" cy="104" rx="30" ry="6" fill="rgba(45,100,179,.12)"/>' +
      '<circle cx="60" cy="58" r="38" fill="#eaf1fb" stroke="#a9c6ee" stroke-width="2.5"/>' +
      '<circle cx="47" cy="54" r="5" fill="#2d64b3"/>' +
      '<circle cx="73" cy="54" r="5" fill="#2d64b3"/>' +
      '<circle cx="48.6" cy="52.4" r="1.7" fill="#fff"/>' +
      '<circle cx="74.6" cy="52.4" r="1.7" fill="#fff"/>' +
      '<path d="M50 71c4 5 16 5 20 0" fill="none" stroke="#2d64b3" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M40 30l4-9 6 6" fill="#cfe0ff" stroke="#a9c6ee" stroke-width="2" stroke-linejoin="round"/>' +
    '</svg>';

  var FALLBACK_SRC = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(FALLBACK_SVG);

  var CSS = [
    /* ---- 容器 ---- */
    '.pet-root{position:fixed;bottom:var(--pet-offset,24px);right:var(--pet-offset,24px);z-index:9999;',
    'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;',
    'font-size:14px;line-height:1.6;color:#333;-webkit-font-smoothing:antialiased;',
    'text-align:left;box-sizing:border-box;}',
    '.pet-root.pet-left{left:var(--pet-offset,24px);right:auto;}',
    '.pet-root *,.pet-root *::before,.pet-root *::after{box-sizing:border-box;}',

    /* ---- 本体 ---- */
    '.pet-root .pet-body{display:block;width:96px;height:96px;padding:0;border:0;',
    'background:transparent;cursor:pointer;outline:none;}',
    '.pet-root .pet-body:focus-visible{outline:2px solid #4b8bf4;outline-offset:4px;border-radius:12px;}',
    '.pet-root .pet-img{display:block;width:100%;height:100%;object-fit:contain;',
    'filter:drop-shadow(0 8px 14px rgba(24,44,80,.18));',
    'transition:transform .18s ease;}',
    '.pet-root .pet-body:hover .pet-img{transform:translateY(-4px) scale(1.03);}',
    '.pet-root .pet-body:active .pet-img{transform:translateY(-1px) scale(.99);}',
    '.pet-root.pet-talking .pet-img{animation:pet-bob 1.6s ease-in-out infinite;}',
    '@keyframes pet-bob{0%,100%{transform:translateY(0);}50%{transform:translateY(-6px);}}',

    /* ---- 气泡 ---- */
    '.pet-root .pet-bubble{position:absolute;bottom:108px;right:0;width:min(288px,calc(100vw - 32px));',
    'background:#fff;border:1px solid #e3e8ef;border-radius:10px;',
    'box-shadow:0 10px 30px rgba(24,44,80,.16);padding:12px 14px 14px;',
    'display:none;transform-origin:100% 100%;}',
    '.pet-root.pet-open .pet-bubble{display:block;animation:pet-pop .18s ease-out;}',
    '@keyframes pet-pop{from{opacity:0;transform:translateY(6px) scale(.97);}to{opacity:1;transform:none;}}',
    '.pet-root .pet-bubble::after{content:"";position:absolute;bottom:-7px;right:36px;width:12px;height:12px;',
    'background:#fff;border-right:1px solid #e3e8ef;border-bottom:1px solid #e3e8ef;transform:rotate(45deg);}',
    '.pet-root.pet-left .pet-bubble{right:auto;left:0;}',
    '.pet-root.pet-left .pet-bubble::after{right:auto;left:36px;}',

    /* ---- 头部 ---- */
    '.pet-root .pet-head{display:flex;align-items:center;gap:8px;margin-bottom:8px;}',
    '.pet-root .pet-title{font-size:13px;font-weight:700;color:#1f3f70;}',
    '.pet-root .pet-dot{width:6px;height:6px;border-radius:50%;background:#35c46a;flex:none;}',
    '.pet-root .pet-close{margin-left:auto;border:0;background:none;color:#b3bcc7;',
    'font-size:18px;line-height:1;cursor:pointer;padding:0 2px;font-family:inherit;}',
    '.pet-root .pet-close:hover{color:#4b8bf4;}',

    /* ---- 正文 ---- */
    '.pet-root .pet-text{font-size:13px;line-height:1.85;color:#333;',
    'background:#f6f8fb;border-radius:6px;padding:10px 12px;min-height:44px;',
    'white-space:pre-wrap;word-break:break-word;}',
    '.pet-root .pet-text.pet-empty{color:#98a2b0;}',
    '.pet-root .pet-typing{display:inline-flex;gap:4px;align-items:center;height:14px;}',
    '.pet-root .pet-typing i{width:5px;height:5px;border-radius:50%;background:#b9c6d6;',
    'display:block;animation:pet-typing 1.1s infinite ease-in-out;}',
    '.pet-root .pet-typing i:nth-child(2){animation-delay:.15s;}',
    '.pet-root .pet-typing i:nth-child(3){animation-delay:.3s;}',
    '@keyframes pet-typing{0%,60%,100%{opacity:.35;transform:translateY(0);}30%{opacity:1;transform:translateY(-3px);}}',

    /* ---- 问题按钮 ---- */
    '.pet-root .pet-questions{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;}',
    '.pet-root .pet-q{border:1px solid #cddffa;background:#f2f7ff;color:#2b5aa8;',
    'font-size:12px;line-height:1.4;padding:6px 10px;border-radius:14px;cursor:pointer;',
    'font-family:inherit;transition:background .15s,border-color .15s;text-align:left;}',
    '.pet-root .pet-q:hover{background:#e4efff;border-color:#a9c6ee;}',
    '.pet-root .pet-q:focus-visible{outline:2px solid #4b8bf4;outline-offset:2px;}',

    /* ---- 手机端：缩小本体、避开刘海与底部横条、加大按钮 ---- */
    '@media (max-width:720px){',
    '.pet-root{bottom:calc(14px + env(safe-area-inset-bottom,0px));right:14px;}',
    '.pet-root.pet-left{left:14px;right:auto;}',
    '.pet-root .pet-body{width:78px;height:78px;}',
    '.pet-root .pet-bubble{bottom:86px;width:min(288px,calc(100vw - 24px));padding:12px;}',
    '.pet-root .pet-q{padding:9px 12px;font-size:12.5px;}',
    '}'
  ].join('');

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function resolveImage(val) {
    try {
      return typeof val === 'function' ? val() : val;
    } catch (e) {
      return '';
    }
  }

  function createPet(container, options) {
    var mount = typeof container === 'string' ? document.querySelector(container) : container;
    if (!mount) throw new Error('[pet] 找不到容器：' + container);

    var opts = options || {};
    var questions = Array.isArray(opts.questions) ? opts.questions.slice() : [];
    var counts = {};
    var isOpen = false;
    var destroyed = false;
    var pending = 0;

    var title = opts.title || '小助手';
    var greeting = opts.greeting || '有什么想问的吗？';
    var getHint = typeof opts.getHint === 'function' ? opts.getHint : null;

    injectStyles();
    live++;

    /* ---------- 结构 ---------- */
    var root = document.createElement('div');
    root.className = 'pet-root' + (opts.position === 'left' ? ' pet-left' : '');
    root.id = 'pet-' + (++seq);
    if (opts.offset !== undefined) {
      // 用 CSS 变量而不是内联 bottom/right，这样手机端的媒体查询才盖得住
      root.style.setProperty('--pet-offset', opts.offset + 'px');
    }

    root.innerHTML =
      '<div class="pet-bubble" role="dialog" aria-label="' + title + '">' +
        '<div class="pet-head">' +
          '<span class="pet-dot"></span>' +
          '<span class="pet-title"></span>' +
          '<button class="pet-close" type="button" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="pet-text pet-empty" aria-live="polite"></div>' +
        '<div class="pet-questions"></div>' +
      '</div>' +
      '<button class="pet-body" type="button" aria-label="和' + title + '说话">' +
        '<img class="pet-img" alt="">' +
      '</button>';

    mount.appendChild(root);

    var bubbleEl = root.querySelector('.pet-bubble');
    var textEl = root.querySelector('.pet-text');
    var qBoxEl = root.querySelector('.pet-questions');
    var bodyEl = root.querySelector('.pet-body');
    var imgEl = root.querySelector('.pet-img');
    var titleEl = root.querySelector('.pet-title');

    titleEl.textContent = title;

    /* ---------- 贴图 ---------- */
    function applyImage() {
      var src = resolveImage(opts.image) || FALLBACK_SRC;
      imgEl.onerror = function () {
        imgEl.onerror = null;
        imgEl.src = FALLBACK_SRC;
      };
      imgEl.src = src;
      imgEl.alt = opts.fallback || title;
    }
    applyImage();

    /* ---------- 气泡内容 ---------- */
    function setText(text) {
      textEl.classList.remove('pet-empty');
      textEl.textContent = text;
    }

    function showTyping() {
      textEl.classList.remove('pet-empty');
      textEl.innerHTML =
        '<span class="pet-typing"><i></i><i></i><i></i></span>';
    }

    function renderQuestions() {
      qBoxEl.innerHTML = '';
      questions.forEach(function (q) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pet-q';
        btn.textContent = q.label || q.key;
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          ask(q.key);
        });
        qBoxEl.appendChild(btn);
      });
      qBoxEl.style.display = questions.length ? 'flex' : 'none';
    }

    function ask(key) {
      if (!getHint) {
        setText('（还没有接上提示接口：options.getHint 没传）');
        return;
      }
      counts[key] = (counts[key] || 0) + 1;
      var n = counts[key];

      showTyping();
      var token = ++pending;

      var result;
      try {
        result = getHint(key, n);
      } catch (err) {
        setText('（小助手卡了一下，再问一次试试）');
        return;
      }

      Promise.resolve(result).then(function (hint) {
        if (destroyed || token !== pending) return;   // 已经问了新的问题，丢弃旧结果
        var text = (hint === undefined || hint === null || hint === '') ? '……' : String(hint);
        setText(text);
      }).catch(function () {
        if (destroyed || token !== pending) return;
        setText('（小助手卡了一下，再问一次试试）');
      });
    }

    /* ---------- 开关 ---------- */
    function open() {
      if (isOpen || destroyed) return;
      isOpen = true;
      root.classList.add('pet-open');
      if (!textEl.textContent.trim()) {
        textEl.classList.add('pet-empty');
        textEl.textContent = greeting;
      }
      if (typeof opts.onOpen === 'function') opts.onOpen();
    }

    function close() {
      if (!isOpen || destroyed) return;
      isOpen = false;
      root.classList.remove('pet-open');
      if (typeof opts.onClose === 'function') opts.onClose();
    }

    function toggle() {
      isOpen ? close() : open();
    }

    /* ---------- 事件 ---------- */
    function onBodyClick(ev) {
      ev.stopPropagation();
      if (opts.openOnClick === false) return;
      toggle();
    }

    function onCloseClick(ev) {
      ev.stopPropagation();
      close();
    }

    function onDocClick(ev) {
      if (!isOpen) return;
      if (root.contains(ev.target)) return;
      close();
    }

    function onKeydown(ev) {
      if (ev.key === 'Escape' && isOpen) close();
    }

    bodyEl.addEventListener('click', onBodyClick);
    root.querySelector('.pet-close').addEventListener('click', onCloseClick);
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeydown);

    renderQuestions();

    /* ---------- 对外接口 ---------- */
    return {
      /* 重新渲染：贴图重取、按钮重建（游戏进度变了之后调用） */
      refresh: function () {
        if (destroyed) return;
        applyImage();
        renderQuestions();
      },

      /* 让它主动说一句话，并打开气泡 */
      say: function (text) {
        if (destroyed) return;
        if (text === undefined || text === null || text === '') return;
        setText(String(text));
        open();
      },

      /* 销毁：移除 DOM、解绑事件 */
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        bodyEl.removeEventListener('click', onBodyClick);
        document.removeEventListener('click', onDocClick);
        document.removeEventListener('keydown', onKeydown);
        if (root.parentNode) root.parentNode.removeChild(root);
        live--;
        if (live <= 0) {
          var s = document.getElementById(STYLE_ID);
          if (s && s.parentNode) s.parentNode.removeChild(s);
        }
      }
    };
  }

  global.createPet = createPet;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createPet: createPet };

})(typeof window !== 'undefined' ? window : this);

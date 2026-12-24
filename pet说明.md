# 桌宠模块（pet.js）

一个可以塞进任何网页的桌宠：右下角一个小人，点一下弹气泡，气泡里几个固定问题按钮，答案由你自己的函数提供。

纯原生 JS，无框架、无依赖、单个文件。

---

## 一、怎么用

页面里放一个容器（`body` 也行）：

```html
<div id="pet-mount"></div>

<script src="pet.js"></script>
<script>
  const pet = createPet(document.getElementById('pet-mount'), {
    title: '守护者小助手',
    greeting: '有什么想问的吗？',
    image: 'images/site/assistant.png',      // 贴图，换图只改这一行
    questions: [
      { key: 'now',  label: '我现在该干什么？' },
      { key: 'clue', label: '这个谜题有线索吗？' }
    ],
    getHint: function (key, clickCount) {
      // key 是上面按钮的 key，clickCount 是这个按钮第几次被点
      return '你想显示的话';                   // 也可以返回 Promise
    }
  });
</script>
```

---

## 二、对外只有四个东西

| 接口 | 作用 |
|---|---|
| `createPet(container, options)` | 创建，返回下面的对象 |
| `pet.refresh()` | 重新渲染：重取贴图、重建按钮。进度变了之后调用 |
| `pet.say('文本')` | 让它主动说一句话并展开气泡 |
| `pet.destroy()` | 销毁：移除 DOM、解绑所有事件、清掉注入的样式 |

没有第五个。内部状态不会漏出去。

---

## 三、options 全部字段

| 字段 | 类型 | 说明 |
|---|---|---|
| `title` | string | 气泡里的名字，默认「小助手」 |
| `greeting` | string | 第一次展开时的默认话术 |
| `image` | string \| function | 贴图地址。传函数则每次 `refresh()` 重新取一次 |
| `fallback` | string | 贴图的 alt 文字 |
| `questions` | 数组 | `[{ key: 'now', label: '我现在该干什么？' }]` |
| `getHint` | function | `(questionKey, clickCount) => string \| Promise<string>`，**必填** |
| `position` | `'right'` \| `'left'` | 停靠哪边，默认右下 |
| `offset` | number | 距边角像素，默认 24 |
| `openOnClick` | boolean | 点击桌宠是否展开，默认 true |
| `onOpen` / `onClose` | function | 可选回调 |

### 关于 clickCount

同一个问题点第几次，就传几。所以你可以做「第一次给方向，第二次给细节，第三次开始敷衍」：

```js
const hintList = ['先看置顶帖', '试试搜索框', '……你自己想'];
return hintList[Math.min(clickCount - 1, hintList.length - 1)];
```

---

## 四、换贴图

三种方式，选一种：

1. **直接覆盖文件**：把新图存成 `images/site/assistant.png`，同名覆盖。
2. **改一行**：改 `createPet` 里的 `image:` 字段。
3. **按进度换图**：传函数，配合 `refresh()`：

```js
image: () => 'images/site/assistant-' + stage + '.png'
```

图片加载失败会自动换成内置的小图标，不会裂图。

---

## 五、样式为什么不会污染页面

所有 CSS 都由模块自己注入到一个 `<style id="pet-module-styles">` 里，**每一条选择器都以 `.pet-root` 开头**，动画名也统一带 `pet-` 前缀。

实测：29 条规则，没有一条裸选择器（`body`、`*` 之类）。

`destroy()` 之后如果页面上再没有别的桌宠，这个 `<style>` 也会被移除。

---

## 六、要改的东西

- 想加问题：在 `questions` 数组里加一条 `{ key, label }`，`getHint` 里按 key 分支
- 想改气泡尺寸：CSS 里 `.pet-root .pet-bubble` 的 `width`
- 想换位置：`position: 'left'` 或调 `offset`

---

## 七、桌宠差分（换表情 / 动作）

想让桌宠在玩家做了某件事之后换一张图，需要准备一组**同尺寸的差分图**，代码里按状态切文件名。

### 需要准备的图片

建议先做这 5 张，够覆盖主要情绪：

| 文件名 | 状态 | 什么时候切过去 |
|---|---|---|
| `pet-idle.png` | 待机 | 默认状态，平时一直用它 |
| `pet-think.png` | 思考 | 玩家点开问题、等回答的时候 |
| `pet-happy.png` | 开心 | 拿到提示、通关、剧情推进 |
| `pet-worried.png` | 担心 | 玩家连续问同一题、选错、卡关 |
| `pet-ghost.png` | 幽灵 | 阶段 4 那种「他其实是电子幽灵」的剧情 |

可选再加一张 `pet-talk.png`：气泡展开时用，表示「正在说话」。

### 规格（重要）

| 项目 | 要求 |
|---|---|
| 画布尺寸 | **全部差分必须完全一致**，建议 300×300 |
| 背景 | 透明（PNG-24 或 WebP） |
| 构图 | 人物**脚底压在同一条基线上**，否则切换时会上下跳 |
| 占比 | 主体占画面约 80%，头顶留 10% 给气泡 |
| 体积 | 每张 ≤ 120 KB |
| 命名 | 全小写 + 连字符，见上表 |

页面里桌宠显示 96px（手机 78px），300px 的图是 3 倍，够清晰。

### 放在哪

```
images/site/pet/
├─ pet-idle.png
├─ pet-think.png
├─ pet-happy.png
├─ pet-worried.png
└─ pet-ghost.png
```

### 代码怎么接

不用改模块，`image` 本来就支持传函数，配合 `refresh()` 就行：

```js
const PET = { mood: 'idle' };

const pet = createPet(document.body, {
  image: () => 'images/site/pet/pet-' + PET.mood + '.png',
  // ...其余选项
});

function setMood(mood) {
  PET.mood = mood;
  pet.refresh();          // 重新取 image，换成新差分
}

// 临时表情：2 秒后自动回到待机
function flashMood(mood, ms) {
  const prev = PET.mood;
  setMood(mood);
  setTimeout(() => setMood(prev), ms || 2000);
}
```

典型接法：

```js
// 点问题按钮时
btn.onclick = () => { setMood('think'); ... };

// 拿到回答时
pet.say(hint); setMood('happy'); setTimeout(() => setMood('idle'), 2500);
```

### 论坛里已经接好了

`forum.html` 现在就是按这套跑的，不用再改：

| 玩家动作 | 表情 | 持续 |
|---|---|---|
| 点「我现在该干什么？」/「这个谜题有线索吗？」 | `think` | 600ms（等回答） |
| 回答出现 | `happy` | 2.2 秒后回待机 |
| 同一题问到第 3 次 | `worried` | 2.2 秒后回待机 |
| 剧情阶段 4（电子幽灵） | `ghost` | 常驻 |
| 其余时候 | `idle` | 常驻 |

贴图集中在 `PET_IMAGES` 里，路径写错或图没放，会自动退回内置小图标。

### 缺图会怎样

某个差分没放，`<img>` 加载失败会自动退回模块内置的灰蓝小图标，**不会裂图**，但那一下会明显看出「图没了」。所以文件名要和上表严格一致。

如果希望「切到某张没做的图时保持原样」，可以在 `setMood` 里先判断文件是否存在——但对本地文件来说成本不低（要么预加载探测，要么维护一张可用列表）。更省事的办法是一次把 5 张备齐。

---

## 八、演示页

`pet-demo.html` 可以直接双击打开，里面有：

- 三个「阶段」按钮，切换后调 `refresh()` 和 `say()`，能看出进度联动效果
- 完整接入代码

**实际使用**：论坛 `forum.html` 已经换成了这个模块（右下角），4 个阶段 × 2 个问题的提示文案在它的 `HINTS` 里。页脚的「进度预览」按钮可以切阶段试效果。

模块目前的验证：**23 项运行测试 + 25 项静态检查 + 18 项集成测试**全部通过（点击展开、计数累加、Promise 结果、打字动画、点击外部关闭、Esc 关闭、destroy 清理）。

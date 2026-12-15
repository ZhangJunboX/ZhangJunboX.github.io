# Junbo Zhang 个人主页（离线版草稿）

双击 `index.html` 即可在浏览器中打开。所有页面都用相对路径，不联网也能浏览；只有外部链接（DOI、YouTube、新闻）需要联网。

## 目录

```
index.html            首页：左侧栏（照片、姓名、联系方式），右侧依次是简介、教育经历、三个研究方向
projects.html         Research：按三个研究方向列出全部一作论文，每篇配图
publications.html     完整论文列表：期刊 / 国际会议 / 国内会议 / 准备中 / 合著 / 专利
achievements.html     Achievements：动态、奖项、专利、媒体报道
projects/<名字>/       每篇论文一页（参照 GelSight cable 页面，内容精简）
  rack-gripper/         ROBOMECH 2025（ROBOMECH表彰）
  pipette-tase/         IEEE T-ASE 2024（含 arXiv 2207.01214）
  leaf-stimulation/     ICAM 2024
  pipette-calibration/  ROBOMECH 2023
  pipette-spiral/       RSJ 2022 International Session（Best Presentation Award 入围）
  capper/               投稿准备中（使用你上传的图）
assets/css/site.css   全站样式
assets/js/site.js     BibTeX 一键复制、邮箱链接
assets/img/photo.jpg  头像
assets/cv/CV_Zhang_Junbo_ja.pdf   日文简历 PDF（首页“教育经历”右下角的链接）
_source/cv-ja.html    日文简历的源文件，用来生成上面的 PDF；不作为网页公开
```

## 还需要补充的地方

只剩两处，在页面上用橙色虚线框标出：

1. **GitHub 链接**（左侧栏）：在 `index.html`、`projects.html`、`publications.html`、`achievements.html` 里搜索 `TODO: replace href`，把下一行的 `href="#"` 换成你的 GitHub 地址，并删掉 `todo-link` 这个 class。
2. **北航的学院和专业**：首页 `index.html` 里搜索 `[School, Major]`；日文简历在 `_source/cv-ja.html` 里搜索 `[学院・専攻]`。改完简历后，在浏览器里打开 `_source/cv-ja.html`，“打印 → 另存为 PDF”（A4，勾选背景图形），覆盖 `assets/cv/CV_Zhang_Junbo_ja.pdf`。

其余没法提供的信息（RSJ 2022 的合著者、ICAM 2024 的摘要、各篇的原图等）已经不再留空：RSJ 2022 的作者写成“Junbo Zhang et al.”，相关页面只写能确认的内容。

## 关于图片

- **Capper 页**用的是你上传的论文原图。
- **其余各页**的图是专门为本站画的示意图（SVG），不是论文原图。拿到论文 PDF 或原图后，可以把图放进对应项目的 `img/` 目录，再替换页面里的 `<img src="...">`。

## 数字和信息的来源

- T-ASE 页的数字（91 类、<1.0 mm、100 %、0.87 步）取自 arXiv 预印本，正式版如有出入请改。
- 齿条夹爪的“约 3 倍开口、力为 1/3”取自日刊工业新闻（Newswitch，2025 年 3 月）的报道。
- 奖项信息取自日本机械学会 ROBOMECH 部门的获奖名单；专利信息取自大阪大学研究者总览。

## 上线

把整个文件夹上传到 GitHub Pages（例如仓库 `<用户名>.github.io`）或任意静态网站空间即可，不需要构建步骤。

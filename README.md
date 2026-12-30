# Craft Flow Community · 工作流广场

Turn your own photos into a short edit with [Craft Flow](https://github.com/ZSeven-W/craft-flow). Both starter packs render locally with FFmpeg. They use no API key or Google Flow credits.

用自己的照片做一条短片。两款入门工作流都在本机使用 FFmpeg 渲染，无需 API Key，不消耗 Google Flow 积分。

[Share an idea · 提交想法](https://github.com/ZSeven-W/craft-flow-community/issues/new?template=flow-pack-submission.yml) · [Contribute a pack · 投稿指南](CONTRIBUTING.md) · [Registry · 在线目录](registry.json)

## Pick a cut · 选一款试试

| Pack and source · 工作流源码 | Photos in order · 素材顺序 | Default output · 默认输出 |
| --- | --- | --- |
| [Before & After · 原图与成片对比](packs/community-before-after/flow.json) | Two matching landscape views, before and after retouching · 构图接近的两张横图，原图在前 | 1280 × 720 · 4.6 s · [Source URL · 导入链接][before] |
| [Three-shot Lookbook · 三镜头竖版画册](packs/community-lookbook/flow.json) | Three portraits, setting → detail → hero · 三张竖图，全景 → 细节 → 主视觉 | 720 × 1280 · 5.6 s · [Source URL · 导入链接][lookbook] |

[before]: https://raw.githubusercontent.com/ZSeven-W/craft-flow-community/main/packs/community-before-after/flow.json
[lookbook]: https://raw.githubusercontent.com/ZSeven-W/craft-flow-community/main/packs/community-lookbook/flow.json

### Run a pack

1. Open **Workflow Plaza** in a Craft Flow build with community sync. Refresh the catalog, review the pack and choose **Install**. If your build has URL import only, right-click the matching **Source URL** above, copy its address and paste it into **Import**.
2. In **My Flows**, choose your photos in the order shown above. Keep the defaults for the first run. Use 16∶9 landscapes or 9∶16 portraits and leave space at the edges for camera movement.
3. Run the pack to create a new project with a silent H.264 MP4. Change **Seconds per photo** to adjust the pacing. A short dissolve overlaps each pair of adjacent shots.

You need FFmpeg with libx264 and ffprobe. The catalog and downloads use GitHub. The two workflows process photos locally. Creating source assets separately with a generation service may incur charges.

### 如何使用

1. 在支持社区同步的 Craft Flow 中打开**工作流广场**，刷新目录，查看详情并安装。如果当前版本只有链接导入，右键上表对应的「导入链接」，复制链接地址后粘贴到「导入」。
2. 在「我的工作流」中按表格顺序选图，首次运行可保留默认值。横图建议 16∶9，竖图建议 9∶16。画面边缘留出一点空间，方便镜头移动。
3. 点击运行，工作流会新建工程并输出无声 H.264 MP4。修改「每张停留时间」可以调节节奏，转场时相邻两张图会短暂重叠。

本机需有支持 libx264 的 FFmpeg 和 ffprobe。同步和下载工作流需要访问 GitHub，两款工作流都在本机处理照片。另行使用生成服务制作原始素材可能产生费用。

## Share your process · 分享你的做法

Describe a task you repeat, the inputs and the desired result in a [public issue](https://github.com/ZSeven-W/craft-flow-community/issues/new/choose). You can use English or Chinese. No coding is required. If you have a working template, follow the [contribution guide](CONTRIBUTING.md). A maintainer reviews submissions before they appear in the catalog.

不用写代码，也能[提交想法](https://github.com/ZSeven-W/craft-flow-community/issues/new/choose)。告诉我们你经常做什么、手上有什么素材、想得到什么结果。有现成模板可以按[投稿指南](CONTRIBUTING.md)提交，由维护者审核后收录。这里的内容会公开，提交前请去掉私人素材和账号信息。

[MIT License](LICENSE)

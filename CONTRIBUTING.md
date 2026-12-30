# Contributing · 投稿指南

[中文说明](#中文投稿)

## Propose an idea

[Open a submission](https://github.com/ZSeven-W/craft-flow-community/issues/new?template=flow-pack-submission.yml) in English or Chinese. Include the task, assets needed, key steps, desired result and any known dependencies or costs. A description is enough. For a working pack, you can also link to its public source and state how to credit you. Do not upload personal media or an unreviewed project export.

## Submit a working pack

1. Fork this repository. Copy [Before & After](packs/community-before-after) into a new folder under `packs/`. Each folder contains exactly one regular file named `flow.json`. No scripts, media, links to other files or sidecar files.
2. Match the folder name and the pack ID. Start with `community-`, use lowercase ASCII letters, digits and single hyphens, up to 49 characters total. Start with a three-part version such as `1.0.0`. Keep the ID stable and increase the version for every edit to a published pack.
3. Write clear names, labels and descriptions in Chinese and English. Explain the input order, dependencies and expected output. Use a public author name. The optional `authorUrl` may link only to a GitHub profile. Choose a category from `film`, `social`, `publishing`, `effects` and `ecommerce`.
4. Choose one of the local profiles below. Test it in Craft Flow with disposable assets. Report the host version, OS, settings and actual result in your pull request. Credit any source and include only material you can license under [MIT](LICENSE).
5. Run the [checks](#checks--本机检查) from the repository root and commit the workflow together with the generated `registry.json`. A maintainer reviews the change. CI validates data without running the submitted workflow.

## 中文投稿

有想法就可以[填写投稿表](https://github.com/ZSeven-W/craft-flow-community/issues/new?template=flow-pack-submission.yml)，描述场景、所需素材、关键步骤、预期效果和已知费用。有成品可以附公开链接和希望显示的署名。请勿直接上传未检查的工程或私人素材。

若希望直接提交工作流，按以下步骤操作。

1. Fork 本仓库，在 `packs/` 下复制一份[原图与成片对比](packs/community-before-after)。每个目录只放一个普通文件 `flow.json`，不要带脚本、素材、文件链接或其他附加文件。
2. 目录名与 ID 一致，以 `community-` 开头，只用小写英文字母、数字和单个连接号，最长 49 个字符。版本采用三段整数，例如 `1.0.0`。更新已收录的工作流时保留 ID，每次修改都要提高版本。
3. 用中英文写明名称、输入标签、素材顺序、依赖和输出。填写公开署名，可选的 `authorUrl` 仅支持 GitHub 个人主页。分类可选 `film`、`social`、`publishing`、`effects` 或 `ecommerce`。
4. 从下表选一种本机处理方式，用测试素材在插件里运行。在 PR 中写明插件版本、操作系统、设置和实际结果。注明参考来源，只提交有权以 [MIT](LICENSE) 许可分享的内容。
5. 在仓库根目录完成下方检查，将工作流和自动生成的 `registry.json` 一起提交。CI 只校验数据，不会运行投稿的工作流，收录前由维护者审核。

## Accepted profiles · 可收录的工作流

One declarative local step per pack. Set `schemaVersion` to `1`, `runtime` to `declarative`, and both `community` and `noApiKey` to `true`. The registry accepts required image inputs and bounded numbers with defaults. Reference them as `{{inputs.before}}` or `{{inputs.seconds}}`.

目前每款工作流只收录一个本机声明式步骤。沿用示例中的版本标记、运行方式以及社区和免 Key 标记。输入仅支持必选图片和有范围与默认值的数字，通过 `{{inputs.字段名}}` 引用，字段名使用英文字母开头的标识符。

| Action · 动作 | Project → module · 工程与去向 | Parameters · 参数 |
| --- | --- | --- |
| `timeline.render` | `new` → `timeline` | 1–10 images · 每张 1–10 s · dissolve 叠化 0–0.8 s · even dimensions 偶数边长 160–1920 px · `zoom-in`, `zoom-out`, `pan-left`, `pan-right` |
| `compositor.parallax` | `active` → `parallax` · requires layers 需已有分层 | 1–10 s · 30/60 fps · intensity 强度 0–2 · `orbit`, `dolly-in`, `pan-horizontal`, `float-breathe`, `dramatic-reveal` |

No embedded file paths, personal email addresses, tokens, remote actions or paid steps. Review all fields yourself. Automated checks cannot identify every secret. Keep the file at or below 48,000 bytes and use UTF-8, two-space indentation and one final LF.

请勿写入本机路径、私人邮箱、凭据、远程调用或收费步骤。自动检查可能漏掉敏感信息，提交前请逐项核对。文件不超过 48,000 字节，采用 UTF-8、两空格缩进，文件末尾保留一个 LF 换行。

## Checks · 本机检查

Use Node.js 22 or newer. These checks work offline and require no package installation. 使用 Node.js 22 或更新版本，无需安装依赖，可离线运行。

```sh
node scripts/registry.mjs --write
node scripts/registry.mjs
node --test tests/registry.test.mjs
```

The generator derives each source URL and SHA-256 from the pack ID and exact file bytes. Never edit the registry by hand. Pull requests are compared with the base branch using its validator and published registry.

索引生成器根据 ID 和原始文件内容生成来源链接与 SHA-256。请勿手改索引。PR 校验使用目标分支中的检查脚本和已发布索引，防止同版本替换内容。

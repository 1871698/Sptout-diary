# 一盆四季微信云开发初始化

## 部署

1. 使用一盆四季自己的正式小程序 AppID，在微信开发者工具开通云开发，确认这个 AppID 已关联目标云环境。现有配置里的 touristappid 只用于本地演示。不要复用其他项目的 AppID。
2. 将 AppID 写入项目根目录 project.config.json 和 src/manifest.json 的 mp-weixin.appid。将云环境 ID 写入 src/config/cloud.ts 的 cloudEnvironmentId。AppID 和环境 ID 都是标识，无需配置 AppSecret、SecretId 或 SecretKey。
3. 使用云开发的文档数据库创建下列七个集合。给每个集合设置 cloudfunctions/client-data-rules.json 中的自定义规则，禁止客户端直接读写。云存储也应用同一份规则。云函数权限只允许已登录用户调用，并关闭环境的匿名访问。请先设置规则，再上传照片或录入真实数据。
4. 用 pnpm run build:mp-weixin 构建。在开发者工具中导入 sprout-diary **项目根目录**，根目录的 project.config.json 已同时指向构建产物和云函数目录。确认开发者工具选中的云环境与应用配置相同。右键 cloudfunctions/sproutDiary，选择上传并部署（云端安装依赖）。
5. 打开小程序，确认真实新增档案后重启仍能读取。换账号验证隔离，参见下文。

## 集合与权限

| 集合 | 存储内容 |
| --- | --- |
| plants | 植物档案、软删除标记、封面引用 |
| care_plans | 周期、提醒时间与启用状态 |
| care_tasks | 原排期、当前到期日和任务状态 |
| care_records | 实际操作及成长记录，包含照片引用及成长指标 |
| health_observations | 独立健康观察事件，读取时汇入时间轴 |
| plant_photos | 经过校验的云文件 ID、类型、大小和所有者 |
| user_settings | 主题、快照修订号和最近提交操作 ID |

列表按 owner 和 _id 查询。为业务集合建立 owner 升序、_id 升序索引，如控制台要求复合索引则按错误提示创建。按植物翻页的接口另需 owner、plantId、_id 的升序复合索引。照片与设置使用主键读取。

云函数通过 wx-server-sdk 的 getWXContext().OPENID 确定所有者。文档主键由所有者和业务 ID 派生，服务端读取后再检查 owner。客户端 userId 和 owner 不参与授权。关联植物、计划、任务、照片也按同一身份核验。云存储对客户端关闭直接访问，照片经身份校验下载到小程序私有文件目录。

## 数据和异常

- 列表通过游标每页最多读取 50 项，并提供按植物范围读取。现有页面共享一个档案快照，启动时分批组装记录和日历数据。照片内容由组件按需读取。
- 写入仅提交变化的文档。事务以账号修订号防止并发覆盖，网络重试使用同一操作 ID。一次最多提交 40 个文档变更。云端确认后才更新本地内存状态。其他设备有更新时重新读取，表单可保留并重试。
- 图片最多 384 KiB，接受 JPEG、PNG、WebP。微信压缩选图后客户端检查大小，云函数按字节检查大小和图像签名，再写入私有云存储。相同账号的同一图片以内容哈希去重。已经上传但未关联档案的照片仍归当前账号，可在运维侧定期清理。
- 云环境为空时使用独立本地演示库。配置后网络或权限故障会明确提示，数据不会被写入演示库。演示档案及设备本地图片不会自动迁移至云端。

## 两个微信账号验收

1. 用 B 创建植物、检查任务、健康观察和成长照片，保存 B 的业务 ID 和照片引用。
2. 用 A 登录，验证列表中无 B 的数据。以 A 的小程序身份调用 sproutDiary 的 get、commit update、commit remove 和 photoRead，使用步骤 1 的 ID。预期是 NOT_FOUND，且 B 的快照和照片保持原样。提交伪造的 userId 和 owner 不改变结果。
3. 用 A 直接访问云数据库、云存储，预期按安全规则拒绝。用 B 打开照片应成功。用 A 查看 A 自己保存的记录也应成功。
4. 验证断网保存、重试和设备冲突提示。重启确认云数据可恢复。

官方参考：[微信小程序云函数](https://docs.cloudbase.net/recipes/add-cloud-function-wechat-miniprogram) · [数据库事务](https://docs.cloudbase.net/database/transaction) · [云存储规则](https://docs.cloudbase.net/storage/security-rules)

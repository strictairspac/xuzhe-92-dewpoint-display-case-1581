# 清窗展务·展柜露点余量

清窗展务为社区工艺展布置两座模型展柜。志愿者同一时刻记录柜内空气和六处表面温度，开馆前复核玻璃边沿、金属框与托板的结露余量。

## 业务模块

1. 展柜晨检
2. 测温点记录
3. 表面余量校核
4. 复测班次交接
5. 演算对照

核心数据包括 空气温湿读数、表面测温点、复测余量线。

## 浏览器计算

在模拟展柜的室温范围内，用 Magnus 公式从空气温度和相对湿度估算露点。表面温度减露点得到有符号余量。余量不大于零时为达到露点，正余量低于设定值时为待复测，缺测值单独列出。

两座展柜共六处表面，每处在闭馆后（晚测）与开馆前（早测）各有一条带采样时间的读数；录入顺序（常先录晚测、再补早测）不参与判定，每个表面一律取**采样时间最新的有效读数**。工作台的「下一班复测顺序」把六处表面按余量从低到高编号排列，校准修正以偏移量叠加到最新有效表温上。

签发的交接单是不可变凭证：单据内冻结签发时的余量、名次与参数，后续补录或校准修正只改变当前计算；交接页会把每张单据的冻结队列与当前结果逐点比对，对余量、名次或判级发生变化（尤其是升级为达到露点）的风险点给出醒目的漂移提示，供下一班优先复核。同一批读数、参数与方案重跑校核时按批次指纹复用已有结论，不重复增加演算记录；同一演算重复签发也会被拦截。

预置方案和演示资料由 `src/domain/` 提供。首次打开即装载带两轮采样的样例：闭馆后稳定档下北柜上方玻璃签发时余量 +2.0 ℃、复测顺序第 3 位，对其施加 -2.1 ℃ 校准后变为 -0.1 ℃、升至第 1 位并达到露点。记录、演算快照和交接凭证存入当前站点的浏览器存储。每次演算保存输入名称、参数和结果，已有签发记录可随结果导出 JSON（含冻结队列与签发后漂移）。首次打开时装载样例，刷新时保留浏览器状态；Overview 页提供「重置演示样例」。

## 使用方式

```sh
docker compose up -d --build --wait
```

访问 http://localhost:18876。可在命令前添加 `FRONTEND_PORT=其他端口`。容器运行生产版静态页面，NGINX 对前端路由做回落。结束使用后执行 `docker compose down`。

本地开发使用 Node.js 22.23.4。执行 `npm ci` 和 `npm run dev`，生产构建执行 `npm run build`。

| 演示身份 | 录入记录 | 运行演算 | 签发 | 导出签发凭证 |
|---|---|---|---|---|
| 录入员 | 是 | 是 | 否 | 是 |
| 复核员 | 否 | 是 | 是 | 是 |
| 访客 | 否 | 否 | 否 | 否 |

这些身份用于离线演示流程和页面权限。同一浏览器站点上的人可通过页面切换身份，生产部署需要另行引入身份验证才能强制实施访问控制。

## 业务演练

1. 打开模型展柜晨检，确认两柜测温记录的采样顺序。
2. 检查玻璃下角、金属框和托板的空气温湿及表温读数。
3. 按闭馆后稳定档执行一次余量校核。
4. 切换开柜换展档，依次核查低于露点和接近露点的表面。
5. 用饱和空气档检查表面温度等于空气温度时的判级。
6. 保存带余量的班次交接，给下一班安排复测顺序。

## 技术栈

Vue 3.5.47, Vue Router 5.6.1, Pinia 4.1.0, Element Plus 2.14.9, Vite 8.4.1, TypeScript 6.0.3, Node.js 22.23.4, Web Storage, NGINX, Docker Compose

## 目录结构

```text
src/                         浏览器端应用
  main.ts                    挂载 Vue、Pinia、路由和 Element Plus 组件
  Shell.vue                  全局导航与演示身份切换
  router.ts                  五个业务页面的路由与默认跳转
  store.ts                   Pinia 工作区状态与更新订阅
  library.ts                 Element Plus 按钮与状态标签封装
  library-components.d.ts    全局组件的模板类型声明
  domain/                    本项目的业务数据和计算
    records.ts               读数录入字段、轮次定义与六处表面两轮采样样例
    controls.ts              「表面余量校核」的参数与对比方案
    readings.ts              最新有效读数选取、校准叠加与批次指纹
    analysis.ts              Magnus 露点、分点余量、升序复测队列与判级
  pages/                     路由页面
    Overview.vue             「展柜晨检」的示例图与当前进度（可重置样例）
    Records.vue              「测温点记录」的检索、分组、读数补录与校准入口
    Workbench.vue            「表面余量校核」的参数调整、选样、实时复测顺序
    Handoff.vue              「复测班次交接」的历史、签发、冻结凭证与漂移提示
    Compare.vue              「演算对照」对照两次演算的参数、输入、指标和发现
  components/                跨页面的界面组件
    FieldInput.vue           按字段类型显示数值、文本或选项输入
    MetricsStrip.vue         显示关键指标及读数口径
    PlotPanel.vue            把计算结果绘制成条形图或几何图
    QueueBoard.vue            按余量从低到高排列的下一班复测顺序（含校准入口）
    CalibrationDialog.vue    单点校准偏移/校准后表温录入与修正后余量预估
    ReadingsSheet.vue        单表面多轮读数列表、补录、编辑与删除
    PointEditor.vue          新增/编辑表面测点及首条读数
    RecordTable.vue          表面测点明细表（最新采样、基线余量与操作）
    HandoffTicketCard.vue    已签发交接单：冻结队列、签发后漂移与凭证导出
    ResultPanel.vue          组织计算结论、指标、图表与逐项发现
    ScenarioPicker.vue       切换业务预设
    SectionHead.vue          统一页面标题与操作区
  core/                      共享数据模型与本地工作流
    types.ts                 表面测点、读数、校准、队列、快照、交接凭证与身份类型
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 协调读数/校准更新、去重演算与交接签发
    storage.ts               站点隔离存储、v2 结构校验、旧版迁移与读写保护
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与筛选
    drift.ts                 签发冻结队列与当前结果的逐点漂移比对
    dialogs.ts               全局校准对话框开关
    exports.ts               组装并下载含冻结凭证与漂移的交接 JSON
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图和复核结果的样式
    workflow.css             复测队列、交接单、漂移警示与弹窗样式
brief.json                   场景信息、页面标题、主题色与演示流程
index.html                   Vite 应用入口文档
package.json                 运行脚本与锁定的直接依赖
package-lock.json            npm ci 使用的完整依赖锁
vite.config.ts               Vue 插件及生产构建配置
tsconfig.json                TypeScript 和 Vue 模板类型检查配置
Dockerfile                   Node.js 构建与 NGINX 静态发布
compose.yaml                 前端服务、监听端口与健康检查
nginx.conf                   静态资源缓存、健康检查和前端路由回落
.env.example                 前端端口 FRONTEND_PORT 的配置样例
.dockerignore                排除依赖、日志和本地构建目录
.gitignore                   排除本地开发产物与环境文件
```

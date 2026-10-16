# DASH-SAAS-MAP-002 只读映射记录

包版本：DASH-SAAS-MAP-2026-10-14-v2.0。run-id：`20261015-000853`（开始时本地时间）。实际执行模型：grok-4.7，全程未换。

这是本地内存库只读映射，不是业务实现，不是真实联调，不是生产签收。映射已记录。未声明 implemented，未声明 accepted。OPEN-02/03/04 未关闭。

## 哈希核对

执行时复算见 [inputs.json](inputs.json)。`DASH-SAAS-MAP-002.inputs.json` 的 SHA-256 为 `ABA7F017F1B92EC329E9078EEDE1D990D1637E74B2F09292F09B049748DAA3BF`。清单内 12 个冻结文件全部 MATCH，未因哈希不一致停止。

任务包文件本身 SHA-256：`82CAC68E859BE9EB4CBB4F31E81DF2DB3794AAD96D70FF9A2DAC8238354D3179`。

## 探针环境

- saas `createApplication({ databasePath: ':memory:' })`，监听 `127.0.0.1` 临时端口，结束时 `stop()` 关闭。
- 未连接 `1.94.51.126`，未读生产 MySQL，未使用生产凭据，未启动对外服务。
- HTTP 只发四个映射 GET，外加只读错误样本 GET。未发账单或退住的 POST / PATCH / DELETE。
- 内存库种子走 saas 已有模块方法，签名与现有验收夹具相同。登录只为取得模块写入所要求的真实会话；会话秘密未写入证据。
- 本地合成数据：一笔 2026-10 已确认并收款的入住首单，以及一笔 2026-10-20 的退住。`depositRefundableMinor = null` 且标签「待结算」只记录，未做展示。

`probe_error`：无。四组探针均有原始响应，进程退出码 0。

## 四组结论

| 探针 | 结果 |
| --- | --- |
| A 账期汇总 | 200。顶层八个金额字段都在；押金应退为 `null` / 「待结算」。`records[0]` 含 `billId`、`admissionId`、`profileId`、`paymentRefs` 与逐单金额。 |
| B 退住财务 | 200。含 `admissionId`、`operatorId`、`notes` 与 `financialStatus` 七项金额。 |
| C 无会话 | 两个 GET 均为 401 `UNAUTHENTICATED`。响应体无金额、无档案标识。 |
| D 字段检索 | A、B 成功响应中 `isDemo`、`space`、姓名、床号均为 0 命中。 |

## 能否只保留「本月退住人数」

不能。两个成功响应给出的是金额和个案：汇总含应收、已收、欠款、退款、净收和押金；明细含档案标识与逐单金额；退住财务含操作者、备注和单笔金额。响应里没有「本月退住人数、不含姓名与金额」这一聚合。

因此月退住计数映射为 `not-equivalent`。本包没有用退住明细自行加总，也没有补计数接口。大厅允许的不含姓名机构计数仍然不是这两个接口的现成投影。

## 八行映射

完整结构见 [mapping.json](mapping.json)。

1. 账期汇总：`amounts-present-not-hall-projection`
2. 账单明细：`not-hall-safe`
3. 退住财务：`case-financial-present-not-hall-projection`
4. 月退住计数：`not-equivalent`
5. 大厅投影：`not-equivalent`
6. 未授权：`rejected-without-amounts`
7. 错误信封：`shape-differs-codes-not-unified`
8. 空间隔离：`tenant-isolation-is-not-real-demo-isolation`

不能作大厅投影的原因：财务金额、收费明细、欠款和档案/操作者标识都在成功响应里；月退住人数这一不含姓名的聚合不存在。

## 错误信封差异

只记录，不统一错误码。样本见 [evidence/errors.json](evidence/errors.json)。

| 观察 | saas | dash error-protocol |
| --- | --- | --- |
| 形状 | `{ ok:false, error:{ code, message, requestId } }`，无顶层 `kind` | `{ kind:"error", code, message, requestId }` |
| 401 无会话 | `UNAUTHENTICATED` | `UNAUTHENTICATED`，但 dash 要求 `kind` 与 code 同层 |
| 400 缺 `facilityId` | `VALIDATION_FAILED` | `INVALID_REQUEST` |
| 404 未知路径 | `RESOURCE_NOT_FOUND` | `NOT_FOUND` |
| 404 未知入住 | `RESOURCE_NOT_FOUND` | 跨租户/越权应是 403，不降级为 404；本条未知入住是否构成枚举面留待架构方，本包不改码 |

403 未在本探针强制构造：唯一本地会话对所用院区同时持有 `billing:read` 与 `discharge:read`。未为此跨租户发写请求，也未连生产。

## 未验证项

- 不是真实联调，不是共同 MySQL 对账，不能关闭 OPEN-02/03/04。
- 未探测 vitals、device-integration、care、alert。
- 未把响应接到 `server/hall-api.mjs`，未改 `space=real`。
- 未验证 403 信封，未验证 saas 是否存在独立大厅只读凭证。
- A/B 的 0 命中只说明这两个响应没有 `isDemo` / `space`；不能证明真实/演示隔离已经成立。

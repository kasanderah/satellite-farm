# 环穗 (Ringsheaf)

环穗 (Ringsheaf) is a browser farm on the inner surface of a colony ring. This slice is one person's plot on the test satellite 农神VIII: about 3.9 km along the ring by the full width of the band. 农神VIII is the satellite, not the title of the game. The rest of the ring is a frozen neighbor backdrop, so the curl, the walls, and the parent planet still read the way the v3.1 art sample does. Nothing here is multiplayer. Your farm is one JSON document that can later be saved or handed over as a neighbor snapshot.

## 平行版 v6.62-gpt.26 · 第一次值班与甘蓝移栽

首次试玩请点左上角「第一次值班」，再点「开始独立演练」。演练会自动暂停并展开田间图，跟随琥珀色描边走完第一次寄售。点左上角「环穗」或按 ? 可查手册、切换农场。演练使用独立的本机存档，不读取正式农场的排种或库存。确认切换前会尝试保存，写入失败时留在当前页面。新档可直接自由经营。用 `node tools/guide-check.mjs` 检查中途重载、演练结算及切回原农场。

G 选结球甘蓝和 05 号格。普通移栽一份苗，常规田收 96 L。选「加密移栽」用 1.25 份苗，株距缩到 0.44 m，仅落苗时半速，常规田收 120 L。每单重选，未开工可按单元退料。排种推演会预告鲜柜之外的余量。
T 快进到交接，点田间图观察后挂。1 看全车，2 看供苗盘，3 看落苗口。返回 T 继续至入仓，先把 96 L 上柜，余下 24 L 可另售。存档写 v25，仍可读取 v24 至 v1。
新增 `node --test test/transplant.test.mjs` 与 `node tools/transplant-check.mjs` 验证推演、农机、抢占机时、储销及跨档结算。

## 平行版 v6.61-gpt.25 · 接料斗与双早取

- 值班台回肥仓加了一个接料斗。当前批处理中，可以预装 4 份薯皮或 1 捆麦秸。原料和 120 水电会从可用库存与余额扣除，接班前可一起退回。首批手动早取或满期时自动换料，第二批沿用已经预付的水电。
- 首批满 8 日前可以选「开启双早取」，第 8、16 日各出半份。第二批在仓时可改等整份。等满两批共需 36 日，产出两份。若第二批用麦秸，赶早两天凑一份比只等第一批出满、再卖余下一捆少留 560。接料斗与自动交接都属于平行版玩法试验。
- 新档选 05、06 饲料大麦，开后挂打捆。两捆入库后投入一捆，预装另一捆即可比较。点「快进到交接」跨过船期，留意交接记录中的两次出仓。存档独立写入 v24，读取旧平行版 v23 至 v1，既有在制批次保持原计划。
- 新增 test/hopper.test.mjs 和 tools/hopper-check.mjs。需要重载现场的浏览器测试统一从 season.js 读取当前存档键。

## 平行版 v6.60-gpt.24 · 麦秸打捆

- G 田间图选饲料大麦，可给这批田增加「后挂打捆」。收获后把清田改为半速打捆，使用同一机队的工时和道路。失收仍普通清田。推演计入新工时，收成先按麦粒记，整格清田后再交一捆秸秆。
- 新档暂停，选 05 号大麦，点后挂打捆并排种。T 连续两次快进到交接，点田间图看打捆。1／2／3 看全车、拾禾轴与出捆口。T 回到值班台，继续快进到入库，选择回肥仓。
- 包装点每次收一捆，立即付 440。另一条路是花 120 水电，在回肥仓用一捆替代一批薯皮。满 8 日可早取半份，等满 18 日自动收到一份肥料。只抵以后新单的底肥缺口。设备换装、包装点、产出比例和工时均为游戏试验，暂不模拟麦捆转运与独立挂具的库存。
- 存档独立写入 v23，按序兼容旧平行版 v22～v1。新增 test/straw.test.mjs 与 tools/bale-check.mjs 覆盖推演、撤单、失收、交付、旧档及机位操作。

## 平行版 v6.59-gpt.23 · 随车冷罩

- T → 田边挂车。侧卸结束、发车前，可在调度台或三维现场选择一厢结球甘蓝预冷。再次确认付 1,800，包含转仓后的保冷。每趟一次，不可转给另一厢。仅采后未满 4 日的甘蓝可以装罩，延长至采后未满 14 日可上柜。保留原采收时刻、货量和牌价。过期仍可直售。期限和服务费是本版试验。
- 试排以立即整车回仓、按截止先后及时人工交接为前提，计入当前柜位及在库甘蓝。未计后续其他新菜和临时改变发车策略。同品种按上柜截止时间排序。分送按实际入仓量寄售，另一站照常结款。鲜菜柜以外的售货渠道不加价。
- 新档 G 在 05、06 同时排种甘蓝，派车接菜，快进到交接两次。看现场，选 02 厢预冷，按 T 返回并立刻送仓。到仓立即上第一批。第 72 日换船期后继续快进，结款时接着上第二批。两次寄售扣冷藏费后共收 34,200，较一批寄售一批直售多 5,400，均未扣种植开销。
- 独立写入 v22，兼容 v21 至 v1。node tools/cold-check.mjs 实测双厢、冷罩确认、上柜、读档和签收，test/cold.test.mjs 另覆盖分送、时间边界、异常批签及试排对账。

## 平行版 v6.58-gpt.22 · 食堂配餐

- 从双层叶菜架 L 进入「食堂配餐」。站内服务每 24 世界日接受一单，开工须早于本班结束前 2 日。整批使用 96 L 采后未满 4 日的速生叶菜，优先领用最早到期的批次。鲜切清装服务费 400，签收回款 11,600。豆油拌装另需仓内 2 kg 豆油，服务费 600，签收回款 15,000。两种均历时 2 日，签收后整单结款，不产生二次可售的库存。
- 可提前预约或齐料时直接开工。等料不锁库存，允许撤单，截止未开工不扣原料或费用。实际开工时一并核对鲜度、数量和余额，扣料和费用。试排仅计算在架的菜、在库的原料和已经开机的榨油工位。食堂与农场加工车间、鲜菜柜、原联供船期各自独立。
- 新档 L 建架，上下层同时上苗，均分照明，预约清装。约第 18 日领料，点「看装箱」每次推进半日，约第 20 日签收。含装架净增 1,400。另一条路线可先给 05 种大豆，K 建厂预约榨油，T 到第 72 日再建架同时上苗，食堂预订拌装。约第 90 日齐料，第 92 日签收，余 8 kg 油、2 份豆粕和 60 L 大豆。
- 独立写入 v21，兼容 v20 至 v1。node tools/kitchen-check.mjs 实测预约、取消、签收、切换班次、读档和自榨豆油。装箱线按批次绘制，配餐规则和设备位置均为本版试验。

## 平行版 v6.57-gpt.21 · 双层叶菜架

- 按 L 或从生产值班台、仓库、培育层打开。安装占一个空闲分区，排除中枢、加工厂、已用与已预约蛋白槽。架上两层独立上苗，一份灯光功率可均分或优先给其中一层。收完一盘自动转供，切换保留已用的光照工时。设备、叶片及分区远景均参数化生成。
- 每盘全功率需 9 世界日，采收后自动入库 48 L。两层和地表甘蓝共用鲜菜柜，同种货先取最早到期批次，异种可改选。架上试排计入正在寄售的柜期，不锁柜，不假定其他库存也要上柜。架内「看长势」最多推进 3 日，「快进到交接」与值班台共用生产步。推进后暂停，实际生产会保存。
- 新档安装 6,500，给两层各上苗 1,650，先照上层。第 9 日手动寄售上层，第 18 日收下层，第 21 日结清第一笔并上第二批，第 33 日收第二笔。一直均分会在第 18 日同时收菜，只有一批能寄售，另一批可直售。首轮收入差 3,600。数值与灯控规则均为经营试验。
- 本版存档独立写入 v20，兼容 v19 至 v1。node tools/rack-check.mjs 实测灯控、镜头、读档、交接、占柜、到款及错峰与均分的差异。

## 平行版 v6.56-gpt.20 · 分批拣货

- 按 I 或从仓库打开「分批拣货」。按品类展开批次，核对来源、采收日、挂车到仓日、数量和品质。仓内试排暂停世界钟，退出不保存试排顺序。原仓库的百分比出售仍按各批等比例扣货。
- 选入仓顺序、高品质优先或低品质优先，也能点一个批次作为首选。拖动滑杆或输入数量，设置留下多少。短季薯、拉斯提卡、大豆和饲料大麦可一键留出补给或加工的一批原料。确认卖余货后，留仓部分保留原批号、品质和时间，不额外锁库存。
- 短季薯留 80 L 时可只交选中部分，仍按本班一次和加权品质计价。拉斯提卡留 100 L 可看冻干口粮加价。比较项按相同留量从所有批次等比分配。未签收货物和已装舱份额不参与。
- 新档 G 给 05 与 06 同时排短季薯，T 快进至两次收获。比较整格出售 50% 与保留高品质 80 L 后交付补给的总回款。存档独立写入 v19，兼容 v18 至 v1。node tools/picking-check.mjs 验证拣货、重载、确认与留料冻干。

## 平行版 v6.55-gpt.19 · 薯皮回肥

- 值班台 T 新增「回肥仓」。分离制粉得到的 4 份薯皮可留给蛋白培育，或支付水电 120 投入回肥仓。两条线从同一份库存领料。回肥仓一次一批，独立计时，不占用加工厂。
- 满 8 日可提前领取 0.5 份肥料并清仓，继续等到满 18 日会自动入库 1 份。早取不再补发。两个交接点接入快进、台账和定时作业图。肥料计入现有库存，已下单的田块不会自动退款。缺肥且全部用掉时，扣掉水电分别可省 330 和 780。
- 新档先给 05 种拉斯提卡，K 建厂并预约分离制粉，T 快进到车间完工。回肥仓投料后快进到交接，选择早取或等待。再给 06 排一块短季薯，比较采购成本与补给班次。
- 存档独立写入 v18，兼容 v17 至 v1。node tools/compost-check.mjs 在独立浏览器中从同一进度验证提前领取、足期到账、排种和读档撤单。

## 平行版 v6.54-gpt.18 · 田边侧卸

- T 值班台打开「田边挂车」，派车后可「快进看侧卸」。挂车接到批次时暂停，进入田面的三维机位。已在侧卸或待发时可直接「看现场」。原有快进和分送仍可用。
- 用 1 / 2 / 3 切换全车、厢顶和车头，P 继续或暂停。现场按 24 倍世界钟推进，装好或遇到开航、待办会停下。T 或 Esc 回调度，第一厢装好后可快进等下一厢。快进会照常生产、结算并保存。
- 料堆和进度根据作物、采收时刻和模拟时间生成，现场读数只用于观察。挂车接货时整批占厢，签收前不能领用。田边接料机只表示交接，本版未模拟收割机等车和车辆沿路行驶。存档写入 v17，读取较早版本时保留原档。
- 新档在 G 给 05 和 06 一起种短季薯，派车后看两厢先后装满。也可以在旧档给在田作物派车。用 node tools/side-check.mjs 检查现场暂停、刷新、续装和签收。

## 平行版 v6.53-gpt.17 · 两站分送

- 挂车侧卸完成后，T 值班台的「田边挂车」可选分送。按厢调节留仓升数，路线图会显示两站时间和余货实收。发车后半日先到仓，剩余货物再走两日至中枢，签收后结款。整趟扣一次运费。原有整车收运仍可用。
- 「按缺口留料」查当前仓库、已订联供、预约的一批加工和鲜薯补给，按整升向上取整。先算能赶上船的联供，再算车间与补给。数量提示不锁库存，期间其他作业和缺款仍可能影响执行。
- 甘蓝按采收日判断鲜度，联供看签收日。修正开航同刻刚到仓的挂车可能提前装船的问题。第一站分出的库存有独立编号，保留采收批号来源，余货在原厢继续运输。
- 新档 G 给 05 与 06 同时种大豆，K 建厂并预约榨油。T 派车接豆，两厢装好后分送。留 60 L 给榨油，余下 180 L 卖给中枢。日期随作业进度变化。
- 独立存档键 v16，接续同源 v15 至 v1。test/split.test.mjs 测试分送、缺口、保鲜和签收边界。node tools/split-check.mjs 走双厢分送、车间开机、两次途中读档与结款。

## 平行版 v6.52-gpt.16 · 田边挂车

- 按 T，打开「田边挂车」。可派一趟空车接任意或指定作物，车上每厢限一块田的整批收获。首批采后 8 日未发车自动回仓。没有派车、挂车忙或第二批来不及卸完时，仍按普通收运入仓。
- 收获、停车侧卸、签收分开记录。侧卸占 0.25 日，送仓占 0.5 日，中枢整车出售占 2 日。仅签收后入仓或结款。仓内联供和预约加工沿用原顺序，甘蓝保鲜仍从采收时算。田间推演不包含挂车时间，车辆和路线在值班台以示意图呈现，未加入实体道路和收割机联动。
- 试玩可在 G 给 05 和 06 并行排短季薯，T 派车接薯，快进到第一厢装好。试比较先送仓交补给和等第二批拼车后卖给中枢的回款。补给报价只按当前库存估算，需到仓后手动交付。
- 本版使用 v15 存档键，兼容同源 v14 至 v1。新增 test/haul.test.mjs 和 node tools/haul-check.mjs，覆盖同档分流、保鲜、超时、签收与读档。

## 平行版 v6.51-gpt.15 · 跨层领料与收后接班

- B 切换到领料单，每槽可排一张，选择仓库豆粕或库存饲料。空槽能提前留分区等料，忙槽能在收获后原地接下一批。按实有薯皮抵料，指定来源和水电齐全才开槽。同一时刻按槽号先后核算。只执行一批，机械臂不随单续约。
- 分料图显示库存和最高预留量。按不用薯皮的上限估计，避免多张单重复使用同一份薯皮。仅卖余粕会保留预计用量，普通出售与手动调料仍可动用。站内仅模拟库存交接，未加入实体货梯和运输损耗。
- 交期提示假定上批及时收获、料款及时到位。恰在开航时成熟会错过该班。新档可先给 05 排大豆，K 建厂并约冻干，T 快进一项到建成再给 06 排拉斯提卡。冻干开机后约榨油，第 72 日接远航补给，空槽等豆粕开蛴螬，及时收获可赶第 144 日开航。
- 独立存档 v14，兼容同源 v13 至 v1。自动测试见 test/issue.test.mjs。node tools/issue-check.mjs 测试按单留粕和自动接班，node tools/relay-check.mjs 测试错峰种植、豆粕分流和远航交付。

## 平行版 v6.50-gpt.14 · 大豆与双产物

- G 田间图选大豆，常规田领一份种子和一份底肥，生长第 65 至 77 日可收 120 L。推演会显示整批榨油量，T 快进一项可在生长满 53 日后的本地正午进田看豆荚。
- K 加工车间选大豆榨油。每批 60 L 占用同一工位三天，扣水电 500，产出豆油 10 kg 和豆粕 2 份。两项各自按批入仓。可提前约一批，开工前不锁料。
- 按标准牌价，两样全卖比直售原豆少 100。如果两份豆粕都能代替原本需要外购的饲料，则比直售多留 500。上述比较未摊建厂费。仓库可按比例出售，B 蛋白培育可逐份调入豆粕，最后不足一份时调完尾数，调入后不可转卖。计量和一份对一份的折算为玩法试验。
- 使用独立 v13 存档，顺次读取同源 v12 至 v1。运行 node --test test/oil.test.mjs 检查排种、跨批报价和库存。运行 node tools/oil-check.mjs 验证浏览器实玩流程。

## 平行版 v6.49-gpt.13 · 结球甘蓝与鲜菜柜

- G 田间图可排结球甘蓝。每格用一份外购甘蓝苗与一份底肥，允许回料抵肥。移栽、生长与收获由现有机队模拟。生长满 48 日后可在当地正午观察三层抱叶和球心，56 至 66 日进入收获窗口。单格常规田 96 L。
- 一个鲜菜柜一次接一个批次，最多 96 L。手动接收最早到期的新菜，上柜需早于采后第 4 日。满柜比直售多 7,200，12 日后自动结款。不能撤回，未上柜的普通库存保留直售价值。仅售超期批会留下新菜。菜单中的计量、价格、时限和设备能力均是试玩参数，暂未模拟冷链能耗和配送。
- 推演选择「保产多上柜」会在总产量相同的预案中优先选鲜柜加价较多的方案。只计本次田、已有寄售占用和及时手动轮换。新档选 05 与 06 可对比并行和相隔 10 日的两种排期。T 快进一项可在结球时点田间图看近景，快进到交接可在收获和柜位释放时转入仓库。到船期也会暂停一次。
- 独立 v12 存档接续同源 v11 至 v1。新增 test/fresh.test.mjs 和 node tools/fresh-check.mjs，覆盖苗款退还、时限、推演、寄售跨档、两次结款和实机近景。

## 平行版 v6.48-gpt.12 · 生产值班台

- 按 T 或点击顶栏「值班台」。左侧五个等距图标由代码生成，直接前往田间图、加工车间、蛋白培育、仓库和联供。右侧显示未来 72 日的已知节点与最近 16 条交班记录。田间作业只按实际收成记录，不承诺预计入仓时间。
- 打开值班台暂时停表。点「快进一项」查看收成、施工完成、开机或装船等新记录。点「快进到交接」让自动接续的作业继续，遇到新待办、失收、联供缺货预警或开航会停下。手动成熟批次、可交付的鲜薯与收后留仓的原料会提醒一次。已亮的待办不会反复拦停。一次最多到下次开航。
- 两个按钮都会实际生产并写档。快进分批执行原有农机与生产模拟，可随时停止，停止后保持暂停，按 P 继续正常运行。v11 存档接续同源的 v10 至 v1，旧档首次接续从空白交班记录开始。重新打开游戏不会自动重启未完成的快进。
- 新档先暂停，05 排拉斯提卡，J 接远航，K 建厂约冻干。B 开蛴螬交给机械臂，另开手动黑水虻。T 快进到交接，手动收黑水虻，继续看薯余粮、冻干投料和航班结算。测试见 test/shift.test.mjs 和 node tools/shift-check.mjs。

## 平行版 v6.47-gpt.11 · 四槽值守

- 按 B，或从仓库、培育层、联供进入蛋白培育。分区图和世界里的培养槽共用位置。点击空槽、选择分区和产物，再点开槽。四槽可同时工作，中枢、加工厂与在用区不可重复占用。沿用既有地下范围，未改动表层产权。每个槽号代表一批货。
- 只有一个自动收获名额。成熟前可指定、解除或改派，值守的批次到期自动收获一次，其他批次保持手动。空槽不会自动再开。原料、薯皮抵料、虫粪沙回流、联供优先装舱都复用原有规则。黑水虻 13 日可收，蛴螬 65 日可收。收获时间必须早于开航。日程横条表示距成熟还有多久，虚线表示距本班开航还有多久。
- 「到现场」跟随分区内的巡检龙门，近景可切换全区。按 B 回到槽位，C 回地表。巡检动画随暂停停下，伸缩导杆连接横梁和工作头。两个品种复用现场模型。值守为操作层的单批自动化，暂未模拟跨区移动和实物运输。
- 新档 J 接远航，05 号田种拉斯提卡，K 建厂预约冻干。B 开蛴螬并交给机械臂，480× 运行至第 72 日可看联供回执。旧档 v9 至 v1 默认保持手动操作，新档单独写 v10。新增 `test/culture.test.mjs`、`node tools/protein-check.mjs`。版本中的机具、配方、收获周期与经济数字均为游戏原型参数。

## 平行版 v6.46-gpt.10 · 加工车间

- 按 K 或从仓库、联供货单打开车间。拖动画面查看料斗、滚筒、管路与输送台，点复位视角回正。三条工艺共用一套程序生成的机组示意模型，工位状态、动作相位和指示灯读取当前批次。可在未建厂时预览，建厂仍受资金和选址限制。
- 车间打开时世界继续走。按 P 暂停或继续，点倍率直接运行。可按一次「开机时暂停」观察下一批启动。关闭车间后解除观察，生产预约继续保留。若浏览器无法创建第二个 WebGL 画布，投料单仍可使用。
- 一批在制，另可预约一批。施工时或缺料时也能预约。预约不锁料不冻结营收，现金、原料和空闲工位齐备后才扣水电与原料，按实际取料品质计价。单次执行，不会自动购买。开工前可撤约，开工后只能等完成。已预约时要先撤约才能改派或拆厂。联供先取货，余料才进厂。预约错过交期仍执行。
- 可以接环带食堂，立即排 05 大麦、06 拉斯提卡。建厂预约分离制粉，开机时暂停后预约大麦制料。制粉留薯皮，收麦时 80 L 优先装舱，余下 40 L 制成 4 份饲料。只要两项齐货，第 72 日自动结算。关闭网页后不离线生产。
- 新存档单独写 v9，同源继承 v8 至 v1。新增 `test/workshop.test.mjs`、`node tools/workshop-check.mjs`，覆盖排班、撤回、资金、原料、交接时刻、品质核价、读档和跨班订单。

## 平行版 v6.45-gpt.9 · 联供货舱

- 按 J 暂停查看两张货单。每 72 世界日开航一次，每班只能送一张单。开航前可撤单，原货按来源与原价退仓。接单后会从现货和新入仓批次中留出所需数量，不能再卖掉或投入加工。开航时齐货自动收款，缺货全部退仓。保留原有仓库直售与鲜薯补给。
- 新档接「环带食堂」。G 田间图先排 05 饲料大麦，再排 06 拉斯提卡。仓库建厂后将 100 L 拉斯提卡制粉。食堂收 80 L 饲料大麦和 24 kg 精制薯粉，留 40 L 大麦可制料。整单 25,600，比同批直售多 6,600。差额未扣生产成本。排种推演里延后大麦 25 日，可见收获来得及但赶不上开航的情况。
- 「远航补给」需要 20 盒口粮和 180 kg 蛴螬。开槽后需 65 日，到期手动收获才会装舱。冻干需要 5 日，和制粉、制料共用工位。合同价 30,200，口粮品质影响直售价。两单均为原型试验，货船示意图的四组灯随实际装载量变化，尚未模拟物理运输、货品储藏与检疫。
- 推演只估所选一项原料对应的最早备齐时间，按建厂、工位占用、当前在库原料和本批田计时。不会代替玩家下加工单。新存档单独写 v8，可继续读取同源 v7 至 v1。联供测试见 `test/freight.test.mjs` 与 `node tools/freight-check.mjs`。

## 平行版 v6.44-gpt.8 · 留一批麦

- G 田间图新增饲料大麦。用大麦种子，和薯类共用底肥。按点选顺序锁库存，撤回时种子按品种退。只买缺少的部分，原粮不作种。预计入仓日及可制料批数可在排种前查看。
- 先选 05 号种大麦，点 480× 和「穗黄时暂停」，保持选中并打开田间图。第 39 个生长日可看近景。镜头预约只在本次田间图有效。已有代收任务时优先观察代收机。分蘖、灌浆、待收三个阶段分别由三段冠层色阶表示，植株是程序生成的错高穗轴、长芒与叶片。
- 一般田标准 120 L。播完后第 43 至 51 日可开工收割。选择「留 40 L，卖余粮」会出售全仓超出一批的大麦。仓库按入仓顺序跨批取料，40 L 制 4 份自用饲料，用时 2 世界日，水电 200。与制粉、冻干共用工位。原粮直售 2,400，买同量饲料 3,200，需要饲料时，单批自制节省 600，未摊建厂费。无薯皮也能在有空位时从仓库用全额饲料开槽。
- 保留现有地面机队和收获入仓简化，未分别实现谷物割台或侧卸。新存档独立写入 v7，兼容同源旧档 v6 至 v1。新增 `test/barley.test.mjs` 与 `node tools/barley-check.mjs`，涵盖推演、录入和退回麦种、穗黄暂停、收割、卖余粮、制料、读档及蛋白入仓。

## 平行版 v6.43-gpt.7 · 下一季的底肥

- G 打开田间图，选地后进入排种推演。上方可核对种薯和底肥的库存用量、商店补购量、虫粪沙抵扣和付后余额。下单时预留种薯和底肥，按点选顺序分配到各格。商店按缺口比例结算，代收另收费。单格试种、手动播种采用相同的备料规则。
- 仓库建厂，拉斯提卡制粉后可以送薯皮到相邻的非中枢空地开槽。蛴螬收获后，蛋白入仓，虫粪沙能省下部分底肥。可选择留库。培养槽和加工厂不能重叠，邻区无空位时可按 C 手选其他位置。本版暂沿用培育层可选区，不涉及表层土地买卖。
- 底肥与生长期追肥分开。桁架追肥用剩余库存，地面机具的养护成本仍为简化模型。上季收成显示补购额与回料用量，未开工可逐格撤回，退还该格锁定的物料、补购款与代收费。缺钱仍可推演自收，实际不能透支。
- 新档仍有一份种薯、一份肥料。四格原料全缺时补购 10,800，抵掉半份肥后是 10,350。v6.42 的两格代收示例中，第二格现在还需补购 2,700。原料直售价差和收获时机不变。
- 独立存档 v6，沿用同源 v5 至 v1 旧档，不为旧单补扣或虚退材料。新增 `test/inputs.test.mjs` 和 `node tools/inputs-check.mjs`，实测制粉、邻区转送、下一季抵扣、读档、撤单和资金不足。

## 平行版 v6.42-gpt.6 · 跨区代收

按 G，选本行 → 短季薯 → 排种推演。顶部比较相同开工日下的自有机队和增加一台三格宽代收机的结果。直售扣费差额只计本批原料牌价变化和服务费，不含补给加价、加工、其他田或更早腾田的收益。点「试算代收」看专机分工与六种间隔，点「改回自收」可切回。确认前不扣钱。

「签约并排种」每单元预付 1,600。专机从中枢出发，展开割台后每趟覆盖 3 格，作业速度 24 格/分。只接本批收割，原有农机也可支援。不占私人车位，同一时刻限一份委托。未开工的单元可逐格撤回退款，开工后按预订收费，不保证全部收获。最后一格收获或失收后返程，回到接驳位才可再签。G 田间图里点「到田暂停」并保持田间图打开，开始收割时暂停并拉近镜头。关闭田间图、改选单元或刷新会取消这次看车预约。作业本身可续存。

默认新档暂停，05 号拉斯提卡设 +1 日，06 号短季薯设 +12 日。自收推演失收，试排避让免费顺延 1 日可收 80 L 但赶不上本期补给。保持 +12 日请代收，可在本期内收 80 L。按直售比原地失收多 6,400。换一整行并行短季薯则同收 320 L，花 6,400 约早 13.5 日收拾完。其他订单和机队会改变实际结果。费用为试玩参数。

同地址优先读取本版 v5，首次还会尝试从平行版 v4 至 v1 复制存档。旧版不写回。新增 test/contract.test.mjs 和 tools/contract-check.mjs，覆盖委托、退款、机具尺寸、推演、在途读档、昼夜特写。修复了作物近景顶点与阴影着色器误用屏幕导数的问题。

## 平行版 v6.41-gpt.5 · 鲜薯补给

完整解压后双击 Start-Ringsheaf.cmd，保留启动窗口。按 G → 选本行 → 短季薯 → 480× → 排种推演。「保产选优质」先比较本批预计入仓量，同产量再看平均品质。短季薯的短条显示品质，青色为培土带来的提升。虚线标出本期补给截止时间，备齐时间只统计现货和本批预计收成。确认前可改日期。如预测到失收，点「试排避让」，最多向后试 5 天，保留旧订单和批内间隔。只比较推演期内能观察到的结果，插单和施工仍可能改变实际收成。

短季薯生长期 5 日，进入生长后第 4 到 5 日间派机收割。每单元标准收成 80 L，直接出售 8,000。每 24 世界日可在仓库手动交一单 80 L 鲜薯，按入仓顺序取货，结算 12,000 加品质奖励，最多 15,000。过期不扣货，可留到下期。新作物不占用加工厂，拉斯提卡保留原有两条工艺。以上均为试玩参数。

首次尝试从同浏览器同地址的 v3、v2、v1 顺序读取，之后单独写入 ringsheaf.gpt.parallel.farm.v4。旧预约默认为拉斯提卡。新增 npm test 中的补给、混种、取消和读档检查，以及 node tools/supply-check.mjs 浏览器流程。

## 平行版 v6.40-gpt.4 · 从田间到加工厂

Windows 完整解压，双击 Start-Ringsheaf.cmd，保留黑色窗口。按 G 打开田间图，选本行 → 480× → 排种推演。六个间隔自动比较。可按本批总量或本批日均选方案，也可手调。日均按从当前时刻到收拾完的世界日数计算，不包含加工。追肥按实际完成度增产，培土提高品质。上季收成可以核对推演和入仓量。

开局四格、默认机队、没有其他任务时，隔 2 日预计 453 L，约 38.9 日收拾完。隔 15 日预计 542 L，约 71.5 日收拾完。v6.39 曾把一部分行进时间重复用于转弯，预约也可能提前一个时间步。现在按转弯、预约、待机、桁架交接分段推进，推演与实际共享这些边界。玩家插单、施工和调参仍会改变结果。

收获后点仓库。可以在所选自有田下方建一座培育层加工厂，沿用已建的厂。两种工艺共用产能，每批按入仓顺序取拉斯提卡 100 L，开工扣一次水电。制粉需 2 日，产 24 kg 精制薯粉和 4 份薯皮。薯皮抵另一地块蛴螬至多四成饲料。冻干需 5 日，产 20 盒远航口粮，按加权品质加价。差价按成品牌价减该批原料直售价和水电计算，未计厂房、等待或副产物价值。牌价和配方均为试玩参数。

存档独立写入 ringsheaf.gpt.parallel.farm.v3。同浏览器同地址首次尝试从 v2 或 v1 读取，保留原档。不支持关页离线生产。在途加工、机队和作业随档恢复，不要在多个标签同时经营。

运行 npm test、npm run build。node tools/timing-check.mjs 覆盖 120 种计时组合。用本机 Chrome 运行 tools 下的 forecast-check、mill-check、plot-check、season-check 四个 .mjs 脚本，可传本地游戏地址。完整历史测试另有 18 项旧模拟失败。

## 平行版 v6.39-gpt.3 · 排种推演

按 G，选本行，打开排种推演。白色标记可拖动或用方向键逐日调整。可以比较同时开工和间隔 2、5、10、12、15 个世界日这六组候选，同产量时优先较早收拾完的方案。仅按本批产量比较，不代表净收益或全农场最优。也可按自己改过的日期下单。完成后在「上季收成」点单元核对实际与预计数量。

推演冻结场景内的农场时钟，对现有机队、工单、库存、桁架建立副本。按 24 模拟秒步长复用调度、到达、作业窗口和收获规则。沿用当前通路，不推测未来施工、买卖、手动操作或工坊规则调整。到期日和产量是估计值。推演关闭即丢弃副本，仅确认后保存开工日期及预计升数。沿用 v6.38 平行版的 v2 存档，旧记录无预计值也可读取。

验证命令为 `npm test`、`npm run build` 和 `node tools/forecast-check.mjs`。浏览器测试需本机 Chrome，或设置 CHROME。还应回归 plot-check 与 season-check。完整测试基线保留旧版 sim.test.mjs 的 18 项失败。

## 平行版 v6.38-gpt.2 · 田间图

按 G 进入当前 4×4 地块的田间图。点格子定位，空地同时加入或移出草案。选本行后可并行或错峰排种。错峰按选择顺序每隔 15 世界日发起下一单元，未开工前可撤回。全场 480× 适合观察多单元排种。右侧小图与场景标签同步显示作业、含水率或最近一季收成。最近一季的记录按单元覆盖，不是仓库余量。

- 初次进入会尝试从同一浏览器同一来源的上一平行版读取，写入独立键 `ringsheaf.gpt.parallel.farm.v2`，v1 只读。田间图草案不保存，正式安排随单元保存。
- 收割按剩余窗口优先，派机时估计行驶、往返、转弯与养护窗口，必要时为收割留机。这是局部启发式，不能保证重负荷下所有单元均能收获。
- 运行 `npm test`、`npm run build`，再运行 `node tools/plot-check.mjs` 和 `node tools/season-check.mjs`。浏览器测试使用临时用户目录。Windows 发行包将 tools/Start-Ringsheaf.cmd 放在网页同级。
- 复测开局焦点所在行，沿环方向依次对四个空闲单元排种，默认机队、无桁架、无手动干预。每步 6 / 24 / 30 模拟秒，三轮均为并行 436 L，错峰 545 L。不同单元、机队和操作下结果会变化。默认测试 64 项通过，全部 144 项中 18 项旧失败与 v6.36 相同。后续可检查多地块容量、道路阻塞和高负荷时的预计等待时间。

## 平行版 v6.37-gpt.1

从 `cursor/playable-ring-farm-489b@83cca27` 分出。入口是 `index.html`。解压 Windows 可玩包后双击 `Start-Ringsheaf.cmd`，在同一浏览器中使用工坊和主游戏。端口固定为 18637，只监听本机。也可直接打开主游戏，文件模式存档独立。

点击「试种一季」，再点「全场 120×」。自动完成整地、拉斯提卡种植与收拾。喷灌手动发起。入仓后按本单元的入仓按钮打开全场仓库，出售比例作用于整组同类库存。试行牌价为拉斯提卡标准产量每批 12,000。暂未加入投入品全成本和离线收益。

- 独立本地键 `ringsheaf.gpt.parallel.farm.v1`。保留外层 schema 2，在 season v1 记录单元、计划、工单、机队和在途桁架。快照一次写入。读取失败会保留原档。预览参数 view、fresh 不写入。切勿同时打开多个游戏标签页操作同一份档。
- `npm ci && npm test && npm run build`，然后运行 `node tools/season-check.mjs`。使用临时 Chrome 配置，可通过 CHROME 指定浏览器路径。脚本会反复刷新并核对单元、库存、现金。
- 首轮完成后建议检查多人调度前的多单元拥塞、建筑绕行与工坊规则变更兼容性。旧 sim.test.mjs 基线已有 18 项失败，未移除这些测试。下方为 v6.36 及更早的历史说明。

## Run

Open `index.html` in a browser. It is a single file: no server, no network.

`asset-lab.html` is the design sandbox, titled 环穗 · 资产工坊. The playable game uses the hub plot, the empty grow-deck unit (抬缘白台), and the grub trough from that sandbox. Notes typed in the sandbox stay in this browser and do not touch a saved game. The field loop no longer reads the workshop fleet or the potato stage document. See `docs/framework-b.md`.

`flow.html` is 环穗 · 产物流向. It draws the potato → starch and peel → grub and frass loop from `src/products.js`, the same table the shop, the mill, and the culture tanks read. A header link and the admin panel both open it.

To rebuild after changing `src/`:

```bash
npm install
npm test
npm run build
```

`npm test` checks framework B (whole-field jobs, the 拉斯提卡 loop, the dispatcher) and the save contract. The page itself is the 3D client.

Art cameras, same as the sample: `index.html?view=far`, `mid`, `near`, `cut`, `up`. Add `fresh=1` to ignore a saved game. `rate=4` still sets the world clock for that session. A higher multiplier speeds the clock and the machine together. The speed control sits on the clock.

## Play

This slice is framework B, written up in `docs/framework-b.md`. Point at your field. **整地** runs the 清地 recipe: one hard job, 犁地, and the whole field becomes 一般田地. **种植** then 拉斯提卡. 播种 is hard; the growth clock starts when sowing finishes. After 成熟 the same 万能农机 harvests and tidies. 收拾 returns the field to 一般田地, so the next planting does not need another plow. Jobs are whole-field. The machine's width and progress live on the work order, not on the ground.

The opening view sits on an empty field next to the hub. The dock shows `C0 · P(x,y)`: hub block C0, east +X, north +Y. Fields outside the salmon plot boundary are a neighbor snapshot. Keys: drag to pan, right-drag to orbit, wheel to zoom, 1–4 still change camera distance, C down to the protein deck and back, N day-night, M map, H hide the HUD. The clock multiplier speeds the world clock and the machine together. 1× is the machine's real meters per second.

## Bottom bar

The buttons along the bottom are the play modes:

- **农机** lists the machines you own and what each is doing. Click one and the camera locks onto it.
- **区域** returns to the field you are working. From the protein deck, 区域 brings you back up.
- **仓库** is the store on the hub. Harvested potatoes and protein lots sit here. Select a lot and sell it to add that lot's listed price to 营收. Each row has a **牌价**. That number is a placeholder for a future market price. It does not change, and there is no price simulation.
- **建设** has three separate actions: 放下 picks a building and clicks the hub to place it, 拆除 selects a hub building and removes it, and 查看 only lists what is already there. A crop field still refuses a building. The opening hub has a warehouse, a garage where the surface machines park, and a small processing shed. They stay until you delete them. 重开 puts the three back.
- **商店** sells 种薯, 肥料, and 饲料. Buying spends 营收. 饲料 is 800. One culture spends one.

## Protein deck

Press **C**, or click a row in the layers panel, to change which layer is shown. The camera stays where it is: pan, orbit, zoom, and the 1–4 distances are kept. If it was locked on a machine, that lock is cleared and the view stays at the machine's current spot instead of jumping or keeping the follow. While an underground layer is showing, the player's own surface is cut away and the cut edge is a section through the deck. Neighbor fields around that opening stay drawn. The deck floor uses the same module as the plot, 7 large cells across and 16 small cells in each. The four culture tanks and the gantry arm sit on the grow deck in the block east of the hub, not on the hub. The hub stays the equipment core, lined up through every layer. Hovering a deck cell draws a selection box. **C** or the surface row brings the surface back without jumping the view. **区域** still returns to the field you are planting. Pick 蛴螬 or 黑水虻, start a tank (that spends one feed), send the arm to tend it, and harvest when the culture reaches its day on the same world clock. 蛴螬 takes 65 world days. 黑水虻 takes 13. The harvest is a protein lot in the warehouse, sold at its own 牌价. If the tank is already running, the line says so. If feed is gone, starting stops until you buy 饲料. The deck and the shop both show how much feed is left. The deck shows a set climate, 30°C and 70% humidity. That is a setpoint, not weather. The surface stays at its constant temperature.

## Admin

The world clock is an admin control. Press **F2** or **\\**, or click **管理**. The panel has 1×, 4×, and 12×, a number field for any other multiplier, and **暂停**. 1× is one real minute per world day. Pause holds the clock, so the potato and the machines stay where they are. The play HUD does not show those controls. Close the panel with F2, \\, or Esc.

## Assets

Press **V**, or open 管理 and click **资产**. The viewer shows the current potato stages (裸垄, 出苗, 封垄, 开花, 碎秧, 起薯), the machines (拖拉机, 播种机, 培土机, 杀秧机, 收获机), and the field tiles (条播, 宽行, 垄作, 水田, 菜畦). Each card is the asset's name and a picture of how it looks now. Click a card to mark it. This is a viewer: there is no upload, account, or editor. Press V or Esc, or click 关闭, to leave it.

The game writes the snapshot to `localStorage` (`ringsheaf.nongshen8.v1`) after you plant, change the clock, or harvest. `?fresh=1` starts from the seeded plot again.

## Snapshot

`exportSnapshot()` returns plain JSON, schema 2:

- `plotId` (`nongshen-viii/plot-01`), `worldDay`, `revenue`, `timeScale`
- `stores`: `seed`, `fertilizer`, `spray`, `feed`
- `warehouse[]`: harvested lots, each with `listPrice` (the listed price, not a live market). Protein lots are marked `kind: "protein"` and priced apart from potatoes.
- `buildings[]`: hub structures (warehouse, garage, processing shed). A shed saved on a crop field is moved onto the hub when the save opens. `keepBuildings` keeps a deleted starter deleted. An older save without that flag still receives the three opening buildings.
- `tanks[]`: the four culture tanks on the protein deck
- `fields[]` for this plot only: `i, j, crop, dir, state, g, s, timer, growT, live, hold, plantedAt, paid, sprayed`
- `harvesters[]` with mode and the field they are on

A future neighbor is this same document, loaded and not stepped. The ware potato payout uses a rough yield (L/ha) and price ($/1000 L) as a scale reference only. The other field colors on the ring are a frozen backdrop, not crops you can plant. There is no late blight, frost, or rain. Surface temperature stays constant. Hilling and vine-kill stay.

## Art

Look, materials, lighting, and the ring bend come from the v3.1 sample and are not a new style. The protein deck stays inside that palette: hard metal plates, cold practical lights, sealed tanks, and a gantry arm. The ring exterior is unchanged. Simulation stays on a flat map (x along the ring, z across, y up). The bend is still `curveWorld` in the vertex shader. Palette, the six shared materials, the low warm sun, AgX, and the HUD chrome are the sample's. Geometry is the sample's; this slice only changes which fields are alive.

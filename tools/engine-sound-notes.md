# 沪上狂飙 · 13 款超跑的排气与座舱调校

在车库点「试听声浪」可听到 7.6 秒的起步、升挡和松油。进赛道后，先用追车视角跑一遍，再切到座舱。两侧建筑的反射与窗内短反射分开处理。车门开度会改变短反射强度，拆掉顶板的 918 只保留较弱的车内反射。

## 音高与音色校准

四冲程发动机的平均点火频率为转速（RPM）× 缸数 ÷ 120。实际最响的频率还受两侧排气、进气、收音位置与转速影响。调校时既要检查音高是否跟着转速走，也要确认模型保留了实录里突出的泛音。

本轮比对了 11 段公开音频。下表涵盖的 488 GTB 使用同系 488 Spider 作辅助参考，992 GT3 RS 参考同代 GT3 与上一代 GT3 RS。Jesko、Veyron、Zonda 沿用现有声库和阶次测量。参考链接见下节。公开录音没有同步转速数据，分析时跟踪连续的频率轨迹，按相对强弱调音。以下数值均来自游戏。

在 Chrome 的 48 kHz Web Audio 中单独渲染玩家引擎，通过游戏总线输出。固定三挡、全负载，关闭座舱效果，设多普勒系数为 1，按 60 Hz 更新。以下依次为 **3000、4500、6000 转**各保持一秒的主峰（Hz）。取第 0.38 至 0.96 秒的左声道加 Hann 窗，补零后按 1 Hz 间隔找 35 Hz 以上的最强频率。试听台采用动态街道混音，短窗读数还受加速、换挡和反射影响。

| 车型 | 上一版 | 本轮 | 听点 |
|---|---:|---:|---|
| 488 GTB | 400 / 150 / 400 | 200 / 300 / 400 | 升转时主音连续，低音和高音跟随主音变化 |
| Senna | 400 / 300 / 400 | 200 / 300 / 800 | 约 5800 转以上二倍频突出，6000 转仍保留 400 Hz |
| P1 | 201 / 300 / 400 | 200 / 300 / 400 | 中段保留较强的三阶共鸣，6000 转时约为 300 Hz |
| SF90 XX | 200 / 300 / 400 | 200 / 300 / 400 | 高转仍有三阶共鸣，尾段增加更高的泛音 |
| 918 Spyder | 200 / 300 / 200 | 200 / 300 / 400 | 提高高转主音，保留六阶和十阶的排气质感 |
| Jesko Attack | 200 / 150 / 200 | 200 / 300 / 400 | 保留较厚的二阶低音，减弱中段突然降调的感觉 |
| 911 GT3 RS | 150 / 225 / 300 | 150 / 225 / 300 | 三阶主音清晰，中高转逐步加强进气声 |
| 812 Superfast | 150 / 225 / 600 | 300 / 450 / 600 | 六阶主音从中转开始抬升，仍有明显的低八度底音 |
| Revuelto | 300 / 450 / 600 | 300 / 450 / 600 | 收油时六阶主音继续随转速下降 |
| LaFerrari | 150 / 225 / 600 | 150 / 225 / 600 | 保留较强的中低转三阶共鸣，调整收油尾音 |
| Zonda Revolución | 300 / 450 / 600 | 300 / 450 / 600 | 减弱低转录音在交接时造成的主音起伏 |
| Chiron | 200 / 300 / 800 | 400 / 600 / 800 | 八阶主音连续，减少中低转的八度来回切换 |
| Veyron Vitesse | 125 / 187 / 250 | 200 / 300 / 400 | 四阶低音为主，八阶随增压逐渐靠近 |

例如，[Senna 多机位示范](https://www.sweetsfx.com/product/mclaren-senna/)约 10.77 至 11.36 秒，可跟踪到约 419 Hz 的音，其二倍频约高 3 dB。[488 Spider 实录](https://commons.wikimedia.org/wiki/File:Ferrari_488_Spider_-_engine_and_exhaust_sound_%28YouTube_X-TXVWZENlA%29.opus)约 34.86 至 35.39 秒，约 447 Hz 的音比二倍频强约 12 dB。以上只描述所选片段。在游戏 6000 转的稳态测量中，两车的 800 Hz 相对 400 Hz 分别约为 +2 dB 和 −6 dB。

### 调校和复测

- `tools/engine_order_balance.json` 的键是曲轴每转的周期数，值是所选阶次之间的相对 dB 目标。修改后运行 `python3 tools/measure_steady_engine.py`，再运行 `npm run build`。生成器按组保持能量，取整时有少量误差。已有独立车内、车外测量的频段仍使用各自的参数。
- `src/sound-profiles.js` 中每辆车有两套排气权重。`src/exhaust-pulses.js` 让两套波形共用曲轴相位，按转速及负载渐变。`src/engine-voice.js` 在行驶时用同一段转速变化控制曲轴和怠速录音。车库试听按已知的时间点插值。
- 除稳态外，还要在 7 秒内从 1600 转扫到红线，松油后用 5 秒回到 1700 转。检查换挡、松油和帧间隔变化时的音高连续性。本轮另测了 26 段车外及座舱行驶、13 段 44.1 kHz 无 AudioWorklet 的视角切换和 19 段 24 帧碰撞。扫描 9、5.5、3.5 kHz 以上信号在 0.25、1、3 毫秒窗内的能量，没有发现同时超过 −48 dBFS 且高于邻近背景 12 dB 的孤立瞬态。手机扬声器和蓝牙设备还需真机听测。

## 上轮高频调校与各车参考

下表两列数值记录上轮调校前后**游戏输出**的 3–7.8 kHz 频段能量占比，单位 dB，基准为同一段的 60 Hz–7.8 kHz 总能量。数值越接近零，该段高频占比越大。测量不代表实车声压或音质评分。

| 车型 | 优化前 | 优化后 | 听点与依据 |
|---|---:|---:|---|
| 812 Superfast | −25 | −24 | 从中转的厚底音过渡到更清晰的 V12 点火主音。[街头录音](https://commons.wikimedia.org/wiki/File:Ferrari_812_Superfast_-_engine_and_exhaust_sound_%28YouTube_UbQ5e4z5WXc%29.opus)与[车外录音资料](https://pole.se/product/ferrari-812-superfast-2018/) |
| LaFerrari | −25 | −23 | 低挡大负载有更集中的中频，保留两套机位的高转谐波。[街头录音](https://commons.wikimedia.org/wiki/File:Ferrari_LaFerrari_-_engine_and_exhaust_sound_%28YouTube_miX50gTQndk%29.opus) |
| 488 GTB | −31 | −22 | 低转脉动、中段双涡轮气流和较长的收油尾音。[GTB 录音资料](https://pole.se/product/ferrari-488-2016/)及同系 [488 Spider 街头录音](https://commons.wikimedia.org/wiki/File:Ferrari_488_Spider_-_engine_and_exhaust_sound_%28YouTube_X-TXVWZENlA%29.opus) |
| SF90 XX Stradale | −28 | −18 | 突出中高转导入座舱的脉动，升挡后迅速回到增压声。[Top Gear Japan 录音](https://topgear.tokyo/2023/06/61029)与[法拉利技术说明](https://www.ferrari.com/content/dam/ferrari-fcom/old/pdf/CS_SF90XXStradale_SF90XXSpider_gbr_update.pdf) |
| Revuelto | −25 | −17 | V12 主音随转速连续抬高，避免把所有能量堆在单一高音上。[兰博基尼原厂排气录音](https://www.lamborghini.com/original/DAM/lamborghini/0_facelift_2025/model_details/revuelto/LB744_Exhaust_MIX8D_230303.m4a) |
| Jesko Attack | −31 | −27 | 中转时强调平面曲轴 V8 的谐波，保留快速升挡时的紧凑节奏。[原厂参数](https://www.koenigsegg.com/technical-specifications-jesko-attack)与[原声库的实车参考](https://www.youtube.com/watch?v=Pf6mSlzcq3A) |
| 911 GT3 RS (992) | −29 | −23 | 高转保留水平对置六缸的主音，加重进气与第二谐波。参考[同代 GT3](https://www.sweetsfx.com/product/porsche-992-gt3/)和[上一代 GT3 RS](https://commons.wikimedia.org/wiki/File:Porsche_911_GT3_RS_-_engine_and_exhaust_sound_%28YouTube_1t2wz1iLHJ4%29.opus) |
| 918 Spyder | −25 | −20 | 短排气收得快，敞篷视角仍能听见街墙反射。[行驶录音](https://commons.wikimedia.org/wiki/File:Porsche_918_Spyder_-_engine_and_exhaust_sound_%28YouTube_LiC9QnoKGA8%29.opus) |
| Senna | −26 | −22 | 中转强调进气，在约 5500 转附近转入更明显的排气高音。[多机位声音示范](https://www.sweetsfx.com/product/mclaren-senna/)和 [Autocar 试驾](https://www.autocar.co.uk/car-review/mclaren/senna) |
| P1 | −34 | −28 | 中低频偏厚，增压建立和泄压比 Senna 更缓。[P1 录音](https://commons.wikimedia.org/wiki/File:McLaren_P1_-_engine_and_exhaust_sound_%28YouTube_M1xuT1ue10c%29.opus) |
| Veyron Grand Sport Vitesse | −32 | −30 | 四涡轮气流与密集低频持续更久，回调输出增益。[Vitesse 试驾](https://www.motortrend.com/reviews/2013-bugatti-veyron-grand-sport-vitesse-first-drive)与[原声库参考](https://www.youtube.com/watch?v=caDV9jfjiRU&t=788s) |
| Chiron | −29 | −22 | 加强低频，在第二对涡轮加入时逐渐打开较亮的气流频段。[街头录音](https://commons.wikimedia.org/wiki/File:Bugatti_Chiron_-_engine_and_exhaust_sound_%28YouTube_BtBU0O3j_ZE%29.opus)与[布加迪原厂资料](https://newsroom.bugatti.com/press-releases/geneva-international-motor-show-2016) |
| Zonda Revolución | −29 | −21 | 高转突出赛车 V12 的金属泛音和短收油。沿用[蒙扎赛道参考](https://www.youtube.com/watch?v=JpKApV-OycQ&t=117s)，另以同系 [Zonda R](https://getcarsounds.com/sounds/pagani-zonda-r/) 启动声检查低转质感 |

### 上轮对比方法和限制

- 上轮分析的 12 段公开音频包含外场、车内、近录与厂商混音。Jesko 和 Veyron 使用现有声库的实车片段或既有阶次测量，结合动力总成资料和试驾说明。新找到的音频仅作分析，游戏运行无需联网取样。
- 网络录音的距离、排气改装、麦克风和转速各不相同。按持续的音高变化挑选片段，区分怠速和加速。只用相对频段、主音和尾音的变化指导调音。保留原车库红线，未根据视频倒推真实阀门开度。
- 游戏测量采用 Chrome 的 48 kHz Web Audio 离线渲染，按 60 Hz 更新。全油门，转速取怠速至红线区间的 88% 和 94%，分别保持一秒。各取第 0.35 至 0.95 秒，按 100 毫秒 Hann 窗、50 毫秒步长分析。逐窗计算频段能量比，在线性域平均后转为 dB 并四舍五入。
- 另以双声道模拟街道试跑。两侧立面距中心线 5 米和 11 米，按各车一挡速度范围安排同样的加速、收油与减速过程。座舱玻璃的早期反射按车宽估算，实际游戏中的建筑反射仍随位置计算。
- 修改音色时可分别检查 `src/sound-profiles.js` 的转速区间与共鸣、`src/exhaust-pulses.js` 的排气脉动以及 `src/race-audio-path.js` 的车窗反射。车库会预排整段声音，行驶时使用同一引擎实时响应操作。中止试听应立即淡出，碰撞后不应有额外的补油声。

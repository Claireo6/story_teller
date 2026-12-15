// 執行方式：node --test tests/
// 用 A 寫的 6 條故事線逐條驗證，再加幾個「玩家亂擺」的情況。
const test = require("node:test");
const assert = require("node:assert/strict");
const LEVEL1 = require("../level1.js");
const { evaluate, getAvailable } = require("../engine.js");

const P = (actor, target, scene, action) => ({ actor, target, scene, action });

const opening = [
  P("眾人", "法厄同", "人間", "嘲笑"),
  P("法厄同", "克呂墨涅", "人間", "尋找"),
];
const promise = P("赫利歐斯", "法厄同", "太陽神宮殿", "承諾");

const stories = {
  原型結局: [...opening, promise,
    P("法厄同", null, "天空", "駕駛太陽車"),
    P("宙斯", "法厄同", "天空", "懲罰"),
    P("法厄同", null, "人間", "死亡")],
  "雪恥——證明神力": [...opening, promise,
    P("法厄同", "赫利歐斯", "天空", "學習"),
    P("法厄同", null, "天空", "駕駛太陽車"),
    P("法厄同", "眾人", "人間", "雪恥")],
  弒父: [...opening, promise,
    P("赫利歐斯", "法厄同", "太陽神宮殿", "拒絕"),
    P("法厄同", "赫利歐斯", "太陽神宮殿", "攻擊"),
    P("赫利歐斯", null, "太陽神宮殿", "死亡")],
  宙斯死亡: [...opening, promise,
    P("法厄同", null, "天空", "駕駛太陽車"),
    P("宙斯", "法厄同", "天空", "接管"),
    P("宙斯", null, "天空", "死亡")],
  "雪恥——懲罰眾人": [...opening,
    P("法厄同", "克呂墨涅", "人間", "學習"),
    P("眾人", "法厄同", "人間", "支持"),
    P("法厄同", "眾人", "人間", "懲罰"),
    P("法厄同", null, "人間", "雪恥")],
  "雪恥——得到認可": [...opening,
    P("法厄同", "克呂墨涅", "人間", "學習"),
    P("眾人", "法厄同", "人間", "支持"),
    P("赫利歐斯", "法厄同", "人間", "父親的認可"),
    P("法厄同", null, "人間", "雪恥")],
};

const expected = {
  原型結局: "original", "雪恥——證明神力": "prove", 弒父: "patricide",
  宙斯死亡: "zeus", "雪恥——懲罰眾人": "punish", "雪恥——得到認可": "approval",
};

for (const [name, panels] of Object.entries(stories)) {
  test("故事線：" + name, () => {
    const r = evaluate(LEVEL1, panels);
    r.panels.forEach((p, i) => assert.equal(p.status, "ok", `第 ${i + 1} 格沒有成立：${p.text}`));
    assert.ok(r.endings.some(e => e.id === expected[name]), "沒有達成結局 " + expected[name]);
  });
}

test("6 條故事線合起來，5 個題目全部能達成", () => {
  const met = new Set();
  for (const panels of Object.values(stories)) evaluate(LEVEL1, panels).goalsMet.forEach(g => met.add(g));
  assert.deepEqual([...met].sort(), [...LEVEL1.goals].sort());
});

test("宙斯接管後，外星人在同一格攻擊宙斯", () => {
  const r = evaluate(LEVEL1, stories.宙斯死亡);
  assert.equal(r.panels[4].events[0]?.passive, "alien");
  assert.equal(r.panels[4].events[0].target, "宙斯");
});

test("原型結局中宙斯及時懲罰，外星人不會出現", () => {
  const r = evaluate(LEVEL1, stories.原型結局);
  assert.ok(r.panels.every(p => p.events.length === 0));
});

test("失控後沒人處理，外星人攻擊法厄同", () => {
  const r = evaluate(LEVEL1, [...opening, promise,
    P("法厄同", null, "天空", "駕駛太陽車"),
    P("眾人", "法厄同", "人間", "嘲笑"),
    P("法厄同", null, "天空", "死亡")]);
  assert.equal(r.panels[4].events[0]?.target, "法厄同");
  assert.equal(r.panels[5].status, "ok");
});

test("沒學習就駕駛 → 失控，不會證明能力", () => {
  const r = evaluate(LEVEL1, [...opening, promise, P("法厄同", null, "天空", "駕駛太陽車")]);
  assert.equal(r.panels[3].ruleId, "失控駕駛");
  assert.ok(!r.final.flags.includes("法厄同.證明能力"));
});

test("還沒解鎖就用卡 → locked", () => {
  const r = evaluate(LEVEL1, [P("法厄同", "赫利歐斯", "太陽神宮殿", "攻擊")]);
  assert.equal(r.panels[0].status, "locked");
});

test("被拒絕後不能再駕駛太陽車", () => {
  const r = evaluate(LEVEL1, [...opening, promise,
    P("赫利歐斯", "法厄同", "太陽神宮殿", "拒絕"),
    P("法厄同", null, "天空", "駕駛太陽車")]);
  assert.equal(r.panels[4].status, "nothing");
});

test("被外星人攻擊≠死亡；打出死亡卡才算死", () => {
  const r2 = evaluate(LEVEL1, [...opening, promise,
    P("法厄同", null, "天空", "駕駛太陽車"),
    P("宙斯", "法厄同", "天空", "接管"),
    P("宙斯", "法厄同", "天空", "懲罰")]);   // 宙斯被外星人攻擊但還沒「死亡」→ 懲罰仍成立
  assert.equal(r2.panels[5].status, "ok");
  const r3 = evaluate(LEVEL1, [P("眾人", "法厄同", "人間", "嘲笑"),
    P("法厄同", "克呂墨涅", "人間", "尋找"), promise,
    P("赫利歐斯", "法厄同", "太陽神宮殿", "拒絕"),
    P("法厄同", "赫利歐斯", "太陽神宮殿", "攻擊"),
    P("赫利歐斯", null, "太陽神宮殿", "死亡")]);
  assert.equal(r3.final.alive["赫利歐斯"], false);
});

test("角色死後再出現在格子裡 → 什麼都做不了", () => {
  const r2 = evaluate({ ...LEVEL1, panelCount: 7 }, [...opening, promise,
    P("赫利歐斯", "法厄同", "太陽神宮殿", "拒絕"),
    P("法厄同", "赫利歐斯", "太陽神宮殿", "攻擊"),
    P("赫利歐斯", null, "太陽神宮殿", "死亡"),
    P("赫利歐斯", "法厄同", "太陽神宮殿", "承諾")]);
  assert.equal(r2.panels[6].status, "nothing");
});

test("getAvailable：第 1 格只有眾人能嘲笑，宮殿還沒開", () => {
  const a = getAvailable(LEVEL1, [], 0);
  assert.deepEqual(a.actionsByCharacter["眾人"], ["嘲笑"]);
  assert.ok(!a.scenes.includes("太陽神宮殿"));
  const b = getAvailable(LEVEL1, opening, 2);
  assert.ok(b.scenes.includes("太陽神宮殿"));
  assert.ok(b.actionsByCharacter["赫利歐斯"].includes("承諾"));
});

test("空格不會讓程式出錯", () => {
  const r = evaluate(LEVEL1, [null, P("眾人", "法厄同", "人間", "嘲笑")]);
  assert.equal(r.panels[0].status, "empty");
  assert.equal(r.panels[1].status, "ok");
  assert.equal(r.panels.length, 6);
});

test("reason 欄位：每種情況都回傳正確的原因", () => {
  const cases = [
    [[P("眾人", "法厄同", "人間", "嘲笑")], 0, "ok", "rule"],
    [[P("眾人", "克呂墨涅", "人間", "嘲笑")], 0, "nothing", "no-rule"],
    [[P("眾人", "眾人", "人間", "嘲笑")], 0, "nothing", "self-target"],
    [[P("赫利歐斯", "法厄同", "太陽神宮殿", "承諾")], 0, "locked", "scene-locked"],
    [[P("法厄同", "眾人", "人間", "攻擊")], 0, "locked", "action-locked"],
    [[{ actor: "眾人", scene: "人間" }], 0, "empty", "empty"],
    [[null], 0, "empty", "empty"],
  ];
  for (const [panels, i, status, reason] of cases) {
    const r = evaluate(LEVEL1, panels).panels[i];
    assert.equal(r.status, status, JSON.stringify(panels));
    assert.equal(r.reason, reason, JSON.stringify(panels));
  }
  // 主角、對象已經死亡
  const dead = [P("眾人", "法厄同", "人間", "嘲笑"), P("法厄同", "克呂墨涅", "人間", "尋找"),
    P("赫利歐斯", "法厄同", "太陽神宮殿", "承諾"), P("赫利歐斯", "法厄同", "太陽神宮殿", "拒絕"),
    P("法厄同", "赫利歐斯", "太陽神宮殿", "攻擊"), P("赫利歐斯", null, "太陽神宮殿", "死亡")];
  const L7 = { ...LEVEL1, panelCount: 8 };
  const r1 = evaluate(L7, [...dead, P("赫利歐斯", "法厄同", "太陽神宮殿", "承諾"), P("法厄同", "赫利歐斯", "太陽神宮殿", "攻擊")]);
  assert.equal(r1.panels[6].reason, "actor-dead");
  assert.equal(r1.panels[7].reason, "target-dead");
});

test("A 的 6 條故事線每一格的 reason 都是 rule", () => {
  for (const panels of Object.values(stories))
    evaluate(LEVEL1, panels).panels.forEach(p => assert.equal(p.reason, "rule"));
});

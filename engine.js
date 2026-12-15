/*
 * engine.js — 規則引擎與過關判定（B 負責）
 *
 * 這個檔案不碰畫面，只做計算：
 *   輸入：玩家擺好的 6 格漫畫（每格 = 主角 + 對象 + 場景 + 動作卡）
 *   輸出：每一格發生了什麼、角色的狀態與表情、達成了哪些結局
 *
 * C 的介面程式只需要呼叫兩個函式：
 *   StoryEngine.evaluate(level, panels)            → 整篇故事的結果
 *   StoryEngine.getAvailable(level, panels, index) → 第 index 格能用哪些卡
 *
 * 每次玩家改動任何一格，就把 6 格全部丟進 evaluate 重算一次。
 * 因為前面的格子會影響後面的格子，只重算一格會算錯。
 */
(function (root) {
  "use strict";

  // ---------- 狀態 ----------
  function createState(level) {
    const state = {
      flags: new Set(),
      scenes: new Set(level.initial.scenes),
      unlocks: new Set(level.initial.unlocks.map(u => key(u.who, u.action))),
      moods: Object.assign({}, level.initial.moods),
      alive: {},
      driver: null,          // 目前誰在駕駛太陽車
      abnormalSince: null,   // 太陽軌跡從第幾格開始異常（null = 正常）
      alienHit: new Set()    // 已經被外星人攻擊過的角色（同一人不重複觸發）
    };
    for (const c of level.characters) state.alive[c] = true;
    return state;
  }

  function key(who, action) { return who + "|" + action; }

  function snapshot(state) {
    return {
      flags: Array.from(state.flags),
      moods: Object.assign({}, state.moods),
      alive: Object.assign({}, state.alive),
      driver: state.driver,
      trajectoryAbnormal: state.abnormalSince !== null
    };
  }

  // ---------- 規則比對 ----------
  function matchField(ruleValue, panelValue) {
    if (ruleValue === "*") return true;                 // 有沒有都可以
    if (ruleValue === null || ruleValue === undefined)  // 這格不能有對象
      return !panelValue;
    return ruleValue === panelValue;
  }

  function findRule(level, state, panel) {
    for (const rule of level.rules) {
      if (!matchField(rule.actor, panel.actor)) continue;
      if (!matchField(rule.target, panel.target)) continue;
      if (!matchField(rule.scene, panel.scene)) continue;
      if (rule.action !== panel.action) continue;
      if ((rule.requires || []).some(f => !state.flags.has(f))) continue;
      if ((rule.forbids || []).some(f => state.flags.has(f))) continue;
      return rule;
    }
    return null;
  }

  function fill(text, vars) {
    return text.replace(/\$(\w+)/g, (_, k) => (vars[k] !== undefined ? vars[k] : "$" + k));
  }

  // ---------- 套用效果 ----------
  function applyEffects(state, effects, vars, index, unlockedOut) {
    const fx = effects || {};
    for (const f of fx.set || []) state.flags.add(f);
    for (const f of fx.clear || []) state.flags.delete(f);
    for (const s of fx.unlockScenes || []) {
      if (!state.scenes.has(s)) { state.scenes.add(s); unlockedOut.push({ type: "scene", scene: s }); }
    }
    for (const u of fx.unlock || []) {
      const k = key(u.who, u.action);
      if (!state.unlocks.has(k)) { state.unlocks.add(k); unlockedOut.push({ type: "action", who: u.who, action: u.action }); }
    }
    if (fx.mood) Object.assign(state.moods, fx.mood);
    if ("driver" in fx) state.driver = fx.driver;
    if (fx.trajectory === "abnormal") {
      if (state.abnormalSince === null) state.abnormalSince = index;
      state.flags.add("太陽.軌跡異常");
    } else if (fx.trajectory === "normal") {
      state.abnormalSince = null;
      state.flags.delete("太陽.軌跡異常");
    }
    if (fx.kill) {
      const who = fill(fx.kill, vars);
      state.alive[who] = false;
      state.flags.add(who + ".死亡");
      state.moods[who] = "死亡";
      if (state.driver === who) state.driver = null;
    }
  }

  // 特殊被動：攻擊的外星人
  // 軌跡在這一格「開始之前」就已經異常，而且這一格結束後還是異常 → 沒人解決 → 攻擊駕駛者
  function runPassives(level, state, index, unlockedOut) {
    const events = [];
    const alien = level.passives && level.passives.alien;
    if (!alien) return events;
    const d = state.driver;
    if (state.abnormalSince !== null && state.abnormalSince < index && d &&
        state.alive[d] && !state.alienHit.has(d)) {
      state.alienHit.add(d);
      state.flags.add(d + "." + alien.effects.setOnDriver);
      state.moods[d] = alien.effects.driverMood;
      const k = key(d, alien.effects.unlockDriverAction);
      if (!state.unlocks.has(k)) {
        state.unlocks.add(k);
        unlockedOut.push({ type: "action", who: d, action: alien.effects.unlockDriverAction });
      }
      events.push({ passive: "alien", target: d, text: fill(alien.text, { driver: d }) });
    }
    return events;
  }

  // ---------- 單格計算 ----------
  function evaluatePanel(level, state, panel, index) {
    const p = panel || {};
    const base = { index, panel: p, ruleId: null, unlocked: [], events: [] };

    if (!p.actor || !p.scene || !p.action) {
      return Object.assign(base, { status: "empty", reason: "empty", text: "（這一格還沒擺滿：需要角色、場景和動作卡）" });
    }
    if (p.target && p.target === p.actor) {
      return Object.assign(base, { status: "nothing", reason: "self-target", text: "角色不能把自己當成對象。" });
    }
    if (!state.scenes.has(p.scene)) {
      return Object.assign(base, { status: "locked", reason: "scene-locked", text: "「" + p.scene + "」場景還沒解鎖。" });
    }
    if (!state.unlocks.has(key(p.actor, p.action))) {
      return Object.assign(base, { status: "locked", reason: "action-locked", text: p.actor + " 還不能使用「" + p.action + "」。" });
    }
    if (!state.alive[p.actor]) {
      return Object.assign(base, { status: "nothing", reason: "actor-dead", text: p.actor + " 已經死了，什麼也做不了。" });
    }
    if (p.target && !state.alive[p.target]) {
      return Object.assign(base, { status: "nothing", reason: "target-dead", text: p.target + " 已經死了。" });
    }

    const rule = findRule(level, state, p);
    if (!rule) {
      return Object.assign(base, { status: "nothing", reason: "no-rule", text: "什麼事都沒有發生。" });
    }
    const vars = { actor: p.actor, target: p.target || "" };
    applyEffects(state, rule.effects, vars, index, base.unlocked);
    return Object.assign(base, { status: "ok", reason: "rule", ruleId: rule.id, text: fill(rule.text, vars) });
  }

  // ---------- 對外函式 ----------
  /**
   * 計算整篇故事。
   * @param level  關卡資料（例如 LEVEL1）
   * @param panels 長度最多 level.panelCount 的陣列，每格 {actor, target, scene, action}，空格可放 null
   * @returns {
   *   panels: 每格的結果 [{index, status, ruleId, text, unlocked, events, after}],
   *   endings: 達成的結局 [{id, goal, title, atPanel}],
   *   goalsMet: 達成的題目名稱陣列,
   *   final: 最後的狀態快照
   * }
   * status："ok" 規則成立｜"nothing" 卡可用但沒事發生｜"locked" 用到還沒解鎖的卡｜"empty" 空格
 * reason：status 的細分原因，給介面判斷用（不要用 text 判斷，text 之後可能會改字）
 *   "rule"          符合規則（status = ok）
 *   "no-rule"       卡都能用、角色都活著，但沒有符合的規則（status = nothing）← AI 旁白只處理這種
 *   "self-target"   對象是自己（nothing）
 *   "actor-dead"    主角已經死了（nothing）
 *   "target-dead"   對象已經死了（nothing）
 *   "scene-locked"  場景還沒解鎖（locked）
 *   "action-locked" 這個角色還不能用這張動作卡（locked）
 *   "empty"         這一格還沒擺滿（empty）
   */
  function evaluate(level, panels) {
    const state = createState(level);
    const results = [];
    const endings = [];
    const reached = new Set();
    const n = level.panelCount;

    for (let i = 0; i < n; i++) {
      const r = evaluatePanel(level, state, panels[i], i);
      if (r.status === "ok") r.events = runPassives(level, state, i, r.unlocked);
      r.after = snapshot(state);
      results.push(r);

      for (const e of level.endings) {
        if (!reached.has(e.id) && e.all.every(f => state.flags.has(f))) {
          reached.add(e.id);
          endings.push({ id: e.id, goal: e.goal, title: e.title, atPanel: i });
        }
      }
    }

    const goalsMet = level.goals.filter(g => endings.some(e => e.goal === g));
    return { panels: results, endings, goalsMet, final: snapshot(state) };
  }

  /**
   * 第 index 格（從 0 開始）可以用哪些卡。只看前面 0..index-1 格。
   * C 可以用它把還不能用的卡變灰。
   */
  function getAvailable(level, panels, index) {
    const state = createState(level);
    for (let i = 0; i < index; i++) {
      const r = evaluatePanel(level, state, panels[i], i);
      if (r.status === "ok") runPassives(level, state, i, []);
    }
    const actionsByCharacter = {};
    for (const c of level.characters) {
      actionsByCharacter[c] = level.actions.filter(a => state.unlocks.has(key(c, a)));
    }
    return {
      characters: level.characters.filter(c => state.alive[c]),
      scenes: level.scenes.filter(s => state.scenes.has(s)),
      actionsByCharacter
    };
  }

  const StoryEngine = { evaluate, getAvailable };
  root.StoryEngine = StoryEngine;
  if (typeof module !== "undefined" && module.exports) module.exports = StoryEngine;
})(typeof globalThis !== "undefined" ? globalThis : this);

/*
 * level1.js — 第一關「法厄同駕車」的規則資料
 * 來源：A 寫的《故事拆解：法厄同駕車》
 *
 * 這個檔案只放「資料」，不放程式邏輯。
 * 要改劇情、改解鎖、加規則，只要改這裡，不用動 engine.js。
 *
 * 名詞：
 *   旗標（flag）：一個字串，代表「某件事已經發生」，例如 "法厄同.知道父親"。
 *   解鎖（unlock）：讓某個角色可以使用某張動作卡，或讓某個場景卡可以使用。
 *   "*"：在 target 欄位代表「有沒有對象都可以」。
 *   null：在 target 欄位代表「這格不能有對象」。
 */
(function (root) {
  const LEVEL1 = {
    id: "phaethon",
    title: "法厄同駕車",
    panelCount: 6,

    characters: ["法厄同", "赫利歐斯", "克呂墨涅", "宙斯", "眾人"],
    scenes: ["人間", "太陽神宮殿", "天空"],
    actions: ["嘲笑", "尋找", "承諾", "支持", "拒絕", "學習", "駕駛太陽車",
              "懲罰", "攻擊", "死亡", "雪恥", "父親的認可", "接管"],

    // 一開始就能用的東西
    initial: {
      scenes: ["人間", "天空"],
      unlocks: [{ who: "眾人", action: "嘲笑" }],
      moods: { "法厄同": "平靜", "赫利歐斯": "平靜", "克呂墨涅": "平靜", "宙斯": "平靜", "眾人": "平靜" }
    },

    // 規則：引擎由上往下找第一條「符合」的規則
    rules: [
      // ── 共同開頭 ──
      { id: "嘲笑", actor: "眾人", target: "法厄同", scene: "人間", action: "嘲笑",
        effects: { set: ["法厄同.懷疑身分"], unlock: [{ who: "法厄同", action: "尋找" }],
                   mood: { "法厄同": "懷疑", "眾人": "嘲笑" } },
        text: "眾人嘲笑法厄同。法厄同對自己的身分感到懷疑，渴望證明自己。" },

      { id: "尋找母親", actor: "法厄同", target: "克呂墨涅", scene: "人間", action: "尋找",
        requires: ["法厄同.懷疑身分"],
        effects: { set: ["法厄同.知道父親"], unlockScenes: ["太陽神宮殿"],
                   unlock: [{ who: "赫利歐斯", action: "承諾" }, { who: "赫利歐斯", action: "拒絕" },
                            { who: "法厄同", action: "學習" }],
                   mood: { "法厄同": "期待" } },
        text: "克呂墨涅告訴法厄同，他的父親是太陽神赫利歐斯，建議他去太陽神宮殿尋找父親。" },

      // ── 太陽神宮殿 ──
      { id: "承諾", actor: "赫利歐斯", target: "法厄同", scene: "太陽神宮殿", action: "承諾",
        requires: ["法厄同.知道父親"],
        effects: { set: ["法厄同.得到願望"], unlock: [{ who: "法厄同", action: "駕駛太陽車" }],
                   mood: { "法厄同": "興奮", "赫利歐斯": "慈愛" } },
        text: "赫利歐斯答應法厄同一個願望。法厄同毫不猶豫：他要駕駛太陽車。" },

      { id: "拒絕", actor: "赫利歐斯", target: "法厄同", scene: "太陽神宮殿", action: "拒絕",
        requires: ["法厄同.得到願望"],
        effects: { set: ["法厄同.被拒絕"], unlock: [{ who: "法厄同", action: "攻擊" }],
                   mood: { "法厄同": "憤怒", "赫利歐斯": "擔憂" } },
        text: "赫利歐斯以安全為由，收回了承諾，拒絕讓法厄同駕駛太陽車。" },

      { id: "攻擊父親", actor: "法厄同", target: "赫利歐斯", scene: "太陽神宮殿", action: "攻擊",
        requires: ["法厄同.被拒絕"],
        effects: { set: ["法厄同.弒父"], unlock: [{ who: "赫利歐斯", action: "死亡" }],
                   mood: { "法厄同": "失控", "赫利歐斯": "重傷" } },
        text: "父親沒有信守承諾，法厄同情緒失控，攻擊了赫利歐斯。" },

      // ── 天空 ──
      { id: "向父親學習", actor: "法厄同", target: "赫利歐斯", scene: "天空", action: "學習",
        requires: ["法厄同.得到願望"], forbids: ["法厄同.被拒絕"],
        effects: { set: ["法厄同.會駕駛"], mood: { "法厄同": "專注" } },
        text: "法厄同認真向父親學習如何駕駛太陽車。之後駕駛就不會失控。" },

      { id: "成功駕駛", actor: "法厄同", target: null, scene: "天空", action: "駕駛太陽車",
        requires: ["法厄同.得到願望", "法厄同.會駕駛"], forbids: ["法厄同.被拒絕"],
        effects: { set: ["法厄同.證明能力"], unlock: [{ who: "法厄同", action: "雪恥" }],
                   driver: "法厄同", mood: { "法厄同": "自豪" } },
        text: "法厄同成功控制太陽車，證明了自己的能力。" },

      { id: "失控駕駛", actor: "法厄同", target: null, scene: "天空", action: "駕駛太陽車",
        requires: ["法厄同.得到願望"], forbids: ["法厄同.被拒絕", "法厄同.會駕駛"],
        effects: { driver: "法厄同", trajectory: "abnormal",
                   unlock: [{ who: "宙斯", action: "懲罰" }, { who: "宙斯", action: "接管" }],
                   mood: { "法厄同": "驚慌" } },
        text: "法厄同駕駛的太陽車逐漸失控，太陽軌跡失序，火焰開始吞噬大地。" },

      { id: "宙斯懲罰", actor: "宙斯", target: "法厄同", scene: "天空", action: "懲罰",
        requires: ["太陽.軌跡異常"],
        effects: { set: ["法厄同.被擊落"], trajectory: "normal", driver: null,
                   unlock: [{ who: "法厄同", action: "死亡" }],
                   mood: { "宙斯": "憤怒", "法厄同": "重傷" } },
        text: "宙斯用閃電擊落太陽車，恢復了秩序。" },

      { id: "宙斯接管", actor: "宙斯", target: "法厄同", scene: "天空", action: "接管",
        requires: ["太陽.軌跡異常"],
        effects: { driver: "宙斯", mood: { "宙斯": "慌張" } },
        text: "宙斯接手太陽車成為新的駕駛者，卻因為不熟悉太陽車，軌跡持續異常。" },

      // ── 人間：學習與名望路線 ──
      { id: "向母親學習", actor: "法厄同", target: "克呂墨涅", scene: "人間", action: "學習",
        requires: ["法厄同.知道父親"],
        effects: { set: ["法厄同.德高望重"], unlock: [{ who: "眾人", action: "支持" }],
                   mood: { "法厄同": "平靜" } },
        text: "法厄同明白旁人的嘲笑改變不了自己的身分，決定不理會質疑，努力向母親學習，成為德高望重的人。" },

      { id: "眾人支持", actor: "眾人", target: "法厄同", scene: "人間", action: "支持",
        requires: ["法厄同.德高望重"],
        effects: { set: ["眾人.支持"],
                   unlock: [{ who: "法厄同", action: "懲罰" }, { who: "法厄同", action: "雪恥" },
                            { who: "赫利歐斯", action: "父親的認可" }],
                   mood: { "眾人": "愧疚", "法厄同": "自信" } },
        text: "眾人發現當年嘲笑的人如今德高望重，懷著愧疚與佩服轉而支持法厄同。" },

      { id: "懲罰眾人", actor: "法厄同", target: "眾人", scene: "人間", action: "懲罰",
        requires: ["眾人.支持"],
        effects: { set: ["眾人.被懲罰"], mood: { "法厄同": "冷酷", "眾人": "恐懼" } },
        text: "法厄同看清了周圍的人，毫不留情地懲罰了他們。" },

      { id: "父親的認可", actor: "赫利歐斯", target: "法厄同", scene: "人間", action: "父親的認可",
        requires: ["法厄同.德高望重"],
        effects: { set: ["法厄同.獲父親認可"], mood: { "赫利歐斯": "自豪", "法厄同": "感動" } },
        text: "法厄同的事蹟傳到赫利歐斯耳裡，赫利歐斯自豪地表示認可。" },

      // ── 雪恥（三種前提，各寫一條）──
      { id: "雪恥-神力", actor: "法厄同", target: "*", scene: "人間", action: "雪恥",
        requires: ["法厄同.證明能力"],
        effects: { set: ["法厄同.雪恥"], mood: { "法厄同": "得意", "眾人": "震驚" } },
        text: "法厄同回到人間，用駕駛太陽車的事蹟向嘲笑他的人證明了自己。" },
      { id: "雪恥-懲罰", actor: "法厄同", target: "*", scene: "人間", action: "雪恥",
        requires: ["眾人.被懲罰"],
        effects: { set: ["法厄同.雪恥"], mood: { "法厄同": "冷酷" } },
        text: "嘲笑過他的人都受到了懲罰，法厄同雪恥了。" },
      { id: "雪恥-認可", actor: "法厄同", target: "*", scene: "人間", action: "雪恥",
        requires: ["法厄同.獲父親認可"],
        effects: { set: ["法厄同.雪恥"], mood: { "法厄同": "釋懷" } },
        text: "得到父親的認可，法厄同終於洗刷了過去的恥辱。" },

      // ── 死亡（任何場景都可以，前提是死亡卡已對該角色解鎖）──
      { id: "死亡", actor: "*", target: "*", scene: "*", action: "死亡",
        effects: { kill: "$actor" },
        text: "$actor 死了。" }
    ],

    // 特殊被動：攻擊的外星人
    // 太陽軌跡異常「撐過一整格」都沒有人解決，外星人就攻擊當時的駕駛者。
    passives: {
      alien: {
        text: "太陽軌跡的異常引來了外星人，外星人攻擊了駕駛者 $driver！",
        effects: { setOnDriver: "被外星人攻擊", unlockDriverAction: "死亡", driverMood: "驚恐" }
      }
    },

    // 結局（＝關卡題目）。所有條件旗標都成立，就算達成。
    endings: [
      { id: "original", goal: "原型結局", title: "原型結局：墜落的法厄同",
        all: ["法厄同.被擊落", "法厄同.死亡"] },
      { id: "prove", goal: "雪恥——證明神力", title: "雪恥——證明神力",
        all: ["法厄同.證明能力", "法厄同.雪恥"] },
      { id: "patricide", goal: "弒父", title: "弒父",
        all: ["法厄同.弒父", "赫利歐斯.死亡"] },
      { id: "zeus", goal: "宙斯死亡", title: "宙斯死亡",
        all: ["宙斯.死亡"] },
      { id: "punish", goal: "雪恥——殺死眾人 或 得到太陽神的認可", title: "雪恥——懲罰眾人",
        all: ["眾人.被懲罰", "法厄同.雪恥"] },
      { id: "approval", goal: "雪恥——殺死眾人 或 得到太陽神的認可", title: "雪恥——得到太陽神的認可",
        all: ["法厄同.獲父親認可", "法厄同.雪恥"] }
    ],

    goals: ["原型結局", "雪恥——證明神力", "弒父", "宙斯死亡", "雪恥——殺死眾人 或 得到太陽神的認可"]
  };

  root.LEVEL1 = LEVEL1;
  if (typeof module !== "undefined" && module.exports) module.exports = LEVEL1;
})(typeof globalThis !== "undefined" ? globalThis : this);

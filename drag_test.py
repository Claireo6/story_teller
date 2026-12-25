"""
《神話說書人》介面測試：六條結局路線 + 拖放操作

使用方式：把這個檔案放在 story_teller 資料夾裡（和 index.html 同一層），執行
    python drag_test.py
程式只會讀取遊戲並在瀏覽器裡操作，不會修改任何檔案。
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(errors="replace")   # 避免 cmd 遇到顯示不出來的字就中斷

GAME = Path(__file__).resolve().parent / "index.html"

# 4 種視窗大小（寬, 高）
VIEWPORTS = [(1920, 1080), (1600, 900), (1366, 768), (1024, 768)]

# 每一格都測 4 種卡：(卡片類型, 卡片名稱, 要放進的欄位, 說明)
CARDS = [
    ("scene", "人間", "scene", "場景"),
    ("character", "眾人", "actor", "主角"),
    ("character", "法厄同", "target", "對象"),
    ("action", "嘲笑", "action", "動作"),
]


def center(box):
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def test_routes(page):
    """載入六條故事線，檢查六格是否都成立，以及是否達成對應的結局。"""
    print("[1] 結局路線")
    passed = 0
    route_ids = page.evaluate("Object.keys(ROUTES)")
    for rid in route_ids:
        page.evaluate("id => loadRoute(id)", rid)
        r = page.evaluate(
            "() => ({ status: result.panels.map(p => p.status),"
            "         endings: result.endings.map(e => ({ id: e.id, title: e.title })) })"
        )
        titles = "、".join(e["title"] for e in r["endings"])
        ok = all(s == "ok" for s in r["status"]) and rid in [e["id"] for e in r["endings"]]
        passed += ok
        print(f"  {'通過' if ok else '失敗'}：{titles or rid}")
    print(f"  小計：{passed} / {len(route_ids)}\n")
    return passed, len(route_ids)


def test_drag(page):
    """用滑鼠把卡片拖進每一格，檢查卡片有沒有放進正確的欄位。"""
    print("[2] 拖放操作")
    passed = total = 0
    for width, height in VIEWPORTS:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(400)
        ok_here = n_here = 0
        for panel in range(6):
            for card_type, name, field, label in CARDS:
                page.evaluate("() => { closeModal(); resetBoard(); }")   # 每次都從空白版面開始
                page.wait_for_timeout(60)
                card = page.locator(f'.card[data-type="{card_type}"][data-id="{name}"]').first.bounding_box()
                slot = page.locator(f'.slot[data-panel="{panel}"][data-field="{field}"]').first.bounding_box()
                x0, y0 = center(card)
                x1, y1 = center(slot)
                page.mouse.move(x0, y0)
                page.mouse.down()
                page.mouse.move(x0, y0 - 30, steps=3)
                page.mouse.move(x1, y1, steps=6)
                page.mouse.up()
                actual = page.evaluate("([i, f]) => panels[i][f]", [panel, field])
                n_here += 1
                if actual == name:
                    ok_here += 1
                else:
                    print(f"  失敗：{width}x{height} 第 {panel + 1} 格的{label}，應為 {name}，實際為 {actual}")
        print(f"  {width}x{height}：{ok_here} / {n_here}")
        passed += ok_here
        total += n_here
    print(f"  小計：{passed} / {total}\n")
    return passed, total


def main():
    if not GAME.exists():
        sys.exit("找不到 index.html，請把這個檔案放進 story_teller 資料夾。")
    headless = "--show" not in sys.argv      # 加上 --show 可以看到瀏覽器操作的過程
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=headless)   # 使用電腦上的 Google Chrome
        page = browser.new_page(viewport={"width": 1600, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(GAME.as_uri())
        page.wait_for_timeout(1000)
        page.evaluate("showScreen('units')")
        page.locator(".unit").first.click()   # 進入第一個單元
        page.wait_for_timeout(500)
        page.evaluate("closeModal()")

        r_ok, r_all = test_routes(page)
        d_ok, d_all = test_drag(page)
        browser.close()

    print(f"網頁錯誤：{len(errors)} 個")
    for e in errors:
        print("  " + e)
    success = r_ok == r_all and d_ok == d_all and not errors
    print("結果：全部通過" if success else "結果：有項目失敗")
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()

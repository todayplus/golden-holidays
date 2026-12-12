"""웹앱(index.html)에서 크롬·웨일 확장앱을 만든다.

    python3 extension/build.py

결과: extension/chrome/, extension/whale/ (압축해제 로드용), extension/dist/*.zip (스토어 업로드용)
      zip은 버전 이름(golden-holidays-chrome-1.0.2.zip)과 고정 이름(golden-holidays-chrome.zip) 두 가지 —
      홈페이지(https://todayplus.github.io/extensions.html)는 고정 이름으로 연결되어 버전을 올려도 링크가 끊기지 않음(둘 다 커밋)
웹앱을 고친 뒤 이 스크립트를 다시 돌리면 확장앱도 같은 내용으로 바뀐다.
"""
import json, re, shutil, zipfile
from pathlib import Path

VERSION = '1.0.2'
ROOT = Path(__file__).resolve().parent
SRC = ROOT.parent / 'index.html'
SHARED = ROOT / 'shared'

NAME = '황금연휴 달력: 2027–2036 연차 계획'
DESC = '2027~2036년 공휴일과 연차 1~2일로 만드는 황금연휴를 한눈에 보고, 내 연차를 계산·분배·기록합니다.'
ICONS = {s: f'icons/icon-{s}.png' for s in (16, 32, 48, 128)}

EXT_CSS = '''
@font-face{font-family:'Barlow Condensed';font-style:normal;font-weight:500;font-display:swap;src:url(fonts/barlow-condensed-latin-500-normal.woff2) format('woff2')}
@font-face{font-family:'Barlow Condensed';font-style:normal;font-weight:600;font-display:swap;src:url(fonts/barlow-condensed-latin-600-normal.woff2) format('woff2')}
@font-face{font-family:'Barlow Condensed';font-style:normal;font-weight:700;font-display:swap;src:url(fonts/barlow-condensed-latin-700-normal.woff2) format('woff2')}
.extrow{display:flex;gap:6px;padding-bottom:8px;flex-wrap:wrap}
.extbtn{border:1px solid var(--rule);background:var(--sheet);border-radius:999px;padding:4px 12px;font:600 13px var(--ko);color:var(--ink);cursor:pointer}
.extbtn:hover{border-color:var(--ink)}
html[data-mode=popup] body{width:var(--popw,640px);min-height:580px}
html[data-mode=popup] .cell{aspect-ratio:auto;height:34px}
html[data-mode=popup] .heat{gap:3px 4px}
.popw{display:inline-flex;align-items:center;gap:6px;margin-left:auto;font-size:12px;color:var(--ink2)}
.popw .seg button{padding:3px 10px;font-size:12px}
html[data-mode=popup] .hero{display:none}
html[data-mode=popup] .top,html[data-mode=panel] .top{position:static}
html[data-mode=popup] .tabs,html[data-mode=panel] .tabs{top:0;margin-top:4px}
'''


def split_app(html):
    m = re.search(r'<script>\n(.*?)\n</script>', html, re.S)
    assert m, 'script not found'
    js = m.group(1)
    rm = re.search(r'^const RAW = (\{.*?\});\n', js, re.M)
    assert rm, 'RAW not found'
    data_js = ('// 공휴일 데이터(웹앱 index.html에서 자동 추출)\n'
               "var GH_START_HASH = typeof location !== 'undefined' ? location.hash : '';\n"
               'var RAW = ' + rm.group(1) + ';\n')
    app_js = js[:rm.start()] + js[rm.end():]
    page = html[:m.start()] + '<script src="data.js"></script>\n<script src="app.js"></script>\n<script src="ext.js"></script>' + html[m.end():]
    # 웹앱 전용 태그 정리(PWA 매니페스트, 아이폰 메타)
    page = re.sub(r'\n<link rel="manifest"[^>]*>', '', page)
    page = re.sub(r'\n<link rel="apple-touch-icon"[^>]*>', '', page)
    page = re.sub(r'\n<meta name="(mobile-web-app-capable|apple-mobile-web-app-[a-z-]+)"[^>]*>', '', page)
    page = page.replace('href="icons/favicon-32.png"', 'href="icons/icon-32.png"')
    page = page.replace('<img src="icons/icon-192.png" alt="">', '<img src="icons/icon-48.png" alt="">')
    page = page.replace('family=Barlow+Condensed:wght@500;600;700&', '')  # 숫자 글꼴은 확장앱에 포함
    page = page.replace('</style>', EXT_CSS + '</style>', 1)
    return page, data_js, app_js


def manifest(target):
    m = {
        'manifest_version': 3,
        'name': NAME,
        'short_name': '황금연휴',
        'version': VERSION,
        'description': DESC,
        'icons': {str(k): v for k, v in ICONS.items()},
        'background': {'service_worker': 'background.js'},
        'permissions': ['alarms'],
    }
    action = {
        'default_popup': 'popup.html',
        'default_title': '황금연휴 달력',
        'default_icon': {'16': ICONS[16], '32': ICONS[32], '48': ICONS[48]},
    }
    if target == 'chrome':
        # 크롬: 주소창 옆 아이콘(팝업) + 옆 패널
        m['action'] = action
        m['permissions'].append('sidePanel')
        m['side_panel'] = {'default_path': 'panel.html'}
        m['minimum_chrome_version'] = '116'
    elif target == 'whale':
        # 웨일: 주소창 옆 아이콘(팝업). 웨일은 action과 sidebar_action을 함께 쓸 수 없다.
        m['action'] = action
    elif target == 'whale-sidebar':
        # 웨일 사이드바 전용(주소창 옆 아이콘 없음). 웨일 규격은 default_page.
        m['name'] = NAME + ' (사이드바)'
        m['sidebar_action'] = {
            'default_page': 'panel.html',
            'default_title': '황금연휴 달력',
            'default_icon': {'16': ICONS[16], '32': ICONS[32]},
            'use_navigation_bar': False,
        }
    return m


def build():
    html = SRC.read_text(encoding='utf-8')
    page, data_js, app_js = split_app(html)
    dist = ROOT / 'dist'
    if dist.exists():
        shutil.rmtree(dist)
    dist.mkdir()
    for target in ('chrome', 'whale', 'whale-sidebar'):
        out = ROOT / target
        if out.exists():
            shutil.rmtree(out)
        (out / 'icons').mkdir(parents=True)
        for mode, fname in (('tab', 'app.html'), ('popup', 'popup.html'), ('panel', 'panel.html')):
            (out / fname).write_text(page.replace('<html lang="ko">', f'<html lang="ko" data-mode="{mode}">', 1), encoding='utf-8')
        (out / 'data.js').write_text(data_js, encoding='utf-8')
        (out / 'app.js').write_text(app_js, encoding='utf-8')
        for f in ('ext.js', 'background.js'):
            shutil.copy(SHARED / f, out / f)
        shutil.copytree(SHARED / 'fonts', out / 'fonts')
        for f in (SHARED / 'icons').glob('*.png'):
            shutil.copy(f, out / 'icons' / f.name)
        (out / 'manifest.json').write_text(json.dumps(manifest(target), ensure_ascii=False, indent=2), encoding='utf-8')
        zpath = dist / f'golden-holidays-{target}-{VERSION}.zip'
        with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
            for f in sorted(out.rglob('*')):
                if f.is_file():
                    z.write(f, f.relative_to(out).as_posix())
        # 홈페이지(todayplus.github.io)는 버전 번호가 없는 고정 이름 zip을 내려받게 한다 — 버전을 올려도 링크가 끊기지 않음
        shutil.copyfile(zpath, dist / f'golden-holidays-{target}.zip')
        print(f'{target}: {out}  ->  {zpath.name} ({zpath.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    build()

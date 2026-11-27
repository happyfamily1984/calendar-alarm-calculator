"""공휴일·국경일·음력 데이터 생성: app/src/main/assets/www/holidays.js
사용법: pip install holidays korean_lunar_calendar && python3 tools/gen_holidays.py [시작연도] [끝연도]
새 임시공휴일이 발표되면 holidays 패키지를 최신으로 올린 뒤 다시 실행한다."""
import sys, json, datetime as dt, holidays
from korean_lunar_calendar import KoreanLunarCalendar
Y0 = int(sys.argv[1]) if len(sys.argv) > 1 else 2020
Y1 = int(sys.argv[2]) if len(sys.argv) > 2 else 2036
rename = {'신정연휴': '신정', '기독탄신일': '성탄절'}
H = {}
for y in range(Y0, Y1 + 1):
    for d, n in sorted(holidays.KR(years=y, language='ko').items()):
        for part in n.split('; '):
            H.setdefault(d.isoformat(), []).append(rename.get(part, part))
N = {f'{y}-07-17': ['제헌절'] for y in range(Y0, Y1 + 1) if f'{y}-07-17' not in H}  # 공휴일 아닌 해의 제헌절(국경일)
c, L, d = KoreanLunarCalendar(), [], dt.date(Y0 - 1, 12, 1)
while d <= dt.date(Y1 + 1, 1, 31):
    c.setSolarDate(d.year, d.month, d.day)
    if c.lunarDay == 1:
        L.append([d.isoformat(), c.lunarMonth, 1 if c.isIntercalation else 0])
    d += dt.timedelta(1)
out = f'// 자동 생성: 대한민국 공휴일·국경일 ({Y0}~{Y1}), 음력 월 시작일 — tools/gen_holidays.py\n'
out += 'window.KR_HOLIDAYS=' + json.dumps(H, ensure_ascii=False) + ';\n'
out += 'window.KR_NATIONAL_ONLY=' + json.dumps(N, ensure_ascii=False) + ';\n'
out += 'window.KR_NATIONAL_NAMES=' + json.dumps(sorted({'삼일절', '제헌절', '광복절', '개천절', '한글날'}), ensure_ascii=False) + ';\n'
out += 'window.LUNAR_MONTHS=' + json.dumps(L) + ';\n'
open('app/src/main/assets/www/holidays.js', 'w').write(out)
print(len(H), 'holidays,', len(L), 'lunar months')

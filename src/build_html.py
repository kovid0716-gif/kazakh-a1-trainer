import json, sys

rd = lambda p: open(p, encoding='utf-8').read()
XW = [['анықтаңыз', 'определите'], ['белгілеңіз', 'отметьте'], ['табыңыз', 'найдите'], ['қойыңыз', 'поставьте, вставьте'],
      ['көрсетіңіз', 'укажите'], ['толықтырыңыз', 'дополните'], ['аяқтаңыз', 'закончите'], ['жалғаңыз', 'присоедините'],
      ['сөйлем', 'предложение'], ['сөз', 'слово'], ['тіркес', 'словосочетание'], ['аударма', 'перевод'],
      ['қосымша', 'окончание, аффикс'], ['жалғау', 'окончание'], ['жұрнақ', 'суффикс'], ['мәндес сөз', 'синоним'],
      ['қарама-қарсы мағыналы', 'противоположный по значению'], ['көп нүктенің орнына', 'вместо многоточия'],
      ['асты сызылған', 'подчёркнутый'], ['жақшадағы', 'в скобках'], ['болымсыз', 'отрицательный'], ['сұраулы', 'вопросительный'],
      ['көптік жалғау', 'окончание множественного числа'], ['жуан', 'твёрдый'], ['жіңішке', 'мягкий'],
      ['жатыс септік', 'местный падеж'], ['ілік септік', 'родительный падеж'], ['барыс септік', 'дательно-направительный падеж'],
      ['табыс септік', 'винительный падеж'], ['шығыс септік', 'исходный падеж'], ['көмектес септік', 'творительный падеж'],
      ['сәлеметсіз бе', 'здравствуйте']]
data = rd('data.json').replace('</', '<\\/')
html = f'''<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Казахский А1 и история: тренажёр</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%2322368a'/%3E%3Cpath d='M7 17l6 7L25 8' fill='none' stroke='%23fff' stroke-width='4'/%3E%3C/svg%3E">
<style>
{rd('style.css')}</style></head>
<body><header class="top"><div class="in"><div class="subs" role="group" aria-label="Предмет"></div><nav aria-label="Разделы"></nav></div></header>
<main class="wrap" id="app"><noscript>Чтобы тренажёр заработал, откройте файл в браузере с включённым JavaScript.</noscript></main>
<dialog id="dlg"></dialog>
<script>
const KZ={data};
const XW={json.dumps(XW, ensure_ascii=False)};
{rd('rules.js')}
{rd('hist.js')}
{rd('app.js')}
{rd('exam.js')}
{rd('lex.js')}
{rd('bot.js')}
{rd('bot_hist.js')}
{rd('android.js')}
render();
KzPage.ready=true;
</script></body></html>
'''
open(sys.argv[1], 'w', encoding='utf-8', newline='\n').write(html)
print(len(html.encode()) // 1024, 'KB')

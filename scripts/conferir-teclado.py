"""Abre o app em um emulador Android, digita nos campos e confere se o teclado não cobre o campo em uso."""
import re, subprocess, sys, time, os
import xml.etree.ElementTree as ET
os.makedirs('fotos', exist_ok=True)
log, falhas = open('fotos/resultado.txt', 'w', encoding='utf-8'), []
def diz(m): print(m, flush=True); log.write(m + '\n'); log.flush()
def adb(*a, bin=False):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=90)
    return r.stdout if bin else r.stdout.decode('utf-8', 'replace')
def sh(c): return adb('shell', c)
n = 0
def foto(nome):
    global n; n += 1
    open(f'fotos/{n:02d}-{nome}.png', 'wb').write(adb('exec-out', 'screencap', '-p', bin=True))
def nos():
    for _ in range(6):
        sh('rm -f /sdcard/t.xml; uiautomator dump /sdcard/t.xml')
        x = sh('cat /sdcard/t.xml 2>/dev/null'); i = x.find('<?xml')
        if i >= 0:
            try:
                out = []
                for e in ET.fromstring(x[i:]).iter('node'):
                    b = list(map(int, re.findall(r'-?\d+', e.get('bounds', ''))))
                    if len(b) == 4 and b[2] > b[0] and b[3] > b[1]: out.append((re.sub(r'[\ue000-\uf8ff]', '', e.get('content-desc') or e.get('text') or '').strip(), e.get('class', ''), e.get('focused') == 'true', b))
                return out
            except ET.ParseError: pass
        time.sleep(1)
    return []
W, H = map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1])
def acha(t, campo=False, nth=0):
    a = [x for x in nos() if x[0].startswith(t) and (not campo or 'EditText' in x[1])]
    return a[nth] if a and len(a) > nth else None
def tocar(t, campo=False, nth=0, rolar=6):
    for i in range(rolar + 4):
        x = acha(t, campo, nth)
        if x and x[3][3] - x[3][1] > 8:
            b = x[3]; sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(1.3); return
        if i < 3: time.sleep(1.2)
        else: sh(f'input swipe {W//2} {int(H*.62)} {W//2} {int(H*.34)} 350'); time.sleep(.8)
    foto('nao-achei'); raise SystemExit(f'não achei "{t}". Na tela: ' + ' | '.join(x[0] for x in nos() if x[0])[:900])
def topo_teclado():
    d = sh('dumpsys window'); 
    m = re.search(r'type=ime\b[^\n]*?frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\][^\n]*visible=true', d) or re.search(r'ITYPE_IME[^\n]*?frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\][^\n]*visible=true', d)
    return int(m.group(2)) if m else None
def confere(nome):
    time.sleep(1.5); foto(nome); k = topo_teclado(); f = [x for x in nos() if x[2] and 'EditText' in x[1]]
    aberto = 'mInputShown=true' in sh('dumpsys input_method')
    if not f: falhas.append(nome); diz(f'FALHA {nome}: sem campo em uso (teclado aberto={aberto})'); return
    b = f[0][3]; ok = aberto and k is not None and b[3] <= k and b[3] - b[1] > 60
    diz(f'{"ok   " if ok else "FALHA"} {nome}: campo de {b[1]} a {b[3]}, teclado começa em {k}, aberto={aberto}, tela {W}x{H}')
    if not ok: falhas.append(nome)
def digita(t): sh('input text "' + t.replace(' ', '%s') + '"'); time.sleep(.8)
def voltar(): sh('input keyevent 4'); time.sleep(1.2)
def fecha():
    if 'mInputShown=true' in sh('dumpsys input_method'): voltar()
def entrar(quem):
    tocar('Entrar na minha conta'); tocar('Testar com'); tocar(quem); time.sleep(2)
def sair(): tocar('Conta'); tocar('Sair'); time.sleep(2)
def main():
    sh('settings put secure show_ime_with_hard_keyboard 1'); diz(adb('install', '-r', sys.argv[1]).strip())
    for x in ('CAMERA', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION'): sh('pm grant br.com.autocheck.app android.permission.' + x)
    sh('monkey -p br.com.autocheck.app -c android.intent.category.LAUNCHER 1'); time.sleep(12); foto('abertura')
    tocar('Entrar na minha conta'); tocar('Seu WhatsApp', campo=True); digita('11977'); confere('entrar-whatsapp'); fecha(); voltar()
    entrar('Compradora'); foto('inicio')
    tocar('Meus pedidos'); foto('pedidos'); tocar('Pedir inspeção'); tocar('Marca', campo=True); digita('Honda Fit'); confere('pedido-marca')
    fecha(); tocar('Quilometragem', campo=True); digita('54000'); confere('pedido-km'); fecha(); tocar('Adicionar preço'); tocar('Link do anúncio', campo=True); digita('site.com'); confere('pedido-link'); fecha()
    voltar(); time.sleep(1); tocar('Honda Civic'); foto('pedido'); tocar('Abrir laudo'); tocar('Contestar'); digita('O pneu nao confere'); confere('contestar-janela'); fecha(); foto('janela-sem-teclado'); voltar(); foto('janela-fechada'); voltar(); voltar()
    sair(); entrar('Avaliador'); tocar('Trabalhar como'); tocar('Aceitar inspeção'); tocar('Aceitar e declarar'); tocar('Começar inspeção'); time.sleep(1); foto('janela-comecar'); tocar('Começar inspeção', nth=-1)
    time.sleep(2); foto('checklist'); tocar('Crítico'); tocar('O que você viu', campo=True); digita('Vazamento na tampa'); confere('avaliador-item-1'); digita(' ' + 'texto longo para crescer o campo ' * 7); confere('avaliador-texto-longo'); fecha()
    for _ in range(12): sh(f'input swipe {W//2} {int(H*.7)} {W//2} {int(H*.25)} 200')
    time.sleep(1); foto('fim-do-checklist'); c = [x for x in nos() if x[0] == 'Atenção']; b = c[-1][3]; sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(1.2)
    for _ in range(3): sh(f'input swipe {W//2} {int(H*.6)} {W//2} {int(H*.4)} 200')
    time.sleep(1); f = [x for x in nos() if x[0].startswith('O que você viu') and 'EditText' in x[1]][-1][3]; sh(f'input tap {(f[0]+f[2])//2} {(f[1]+f[3])//2}'); time.sleep(1.3); digita('Risco'); confere('avaliador-ultimo-item'); fecha()
try: main()
except SystemExit as e: falhas.append('roteiro'); diz(f'PAROU: {e}')
except Exception as e: falhas.append('erro'); foto('erro'); diz(f'ERRO: {e!r}')
diz('RESULTADO: ' + ('tudo certo' if not falhas else 'falhas em ' + ', '.join(falhas))); log.close(); sys.exit(1 if falhas else 0)

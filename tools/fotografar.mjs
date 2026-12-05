/* Fotografa a prévia (tools/previa.html) nas três vistas e testa arrastar no navegador.
 * Uso: node tools/fotografar.mjs <pasta-de-saida> [escala] [caminho-do-fontawesome] */
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const raiz = resolve(new URL("..", import.meta.url).pathname);
const [saida = "/tmp/ivm", escala = "1", fa = "/home/user/fa/node_modules/@fortawesome/fontawesome-free"] = process.argv.slice(2);
const tipos = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: Number(escala) });
const erros = [];
pg.on("pageerror", (e) => erros.push(String(e)));
pg.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
await pg.route("http://previa.local/**", async (rota) => {
  const cam = new URL(rota.request().url()).pathname;
  const arquivo = cam.startsWith("/fa/") ? join(fa, cam.slice(4)) : join(raiz, cam);
  try { await rota.fulfill({ body: await readFile(arquivo), contentType: tipos[extname(arquivo)] ?? "application/octet-stream" }); }
  catch { await rota.fulfill({ status: 404, body: "" }); }
});
const abrir = async (qs) => { await pg.goto(`http://previa.local/tools/previa.html?${qs}`); await pg.waitForSelector("body[data-pronto]"); await pg.waitForTimeout(250); };

for (const v of ["mural", "tempo", "colunas"]) {
  await abrir(`vista=${v}`);
  await pg.screenshot({ path: `${saida}/${v}.png` });
}

/* testes de arrastar (no navegador de verdade) */
const resultado = {};
await abrir("vista=mural");
const sino = await pg.locator('.ivm-peca[data-pista]').filter({ hasText: "O sino tocou" }).boundingBox();
await pg.mouse.move(sino.x + 70, sino.y + 120); await pg.mouse.down(); await pg.mouse.move(sino.x + 170, sino.y + 60, { steps: 8 }); await pg.mouse.up();
await pg.waitForTimeout(200);
resultado.moverPeca = await pg.evaluate(() => { const p = __ivm.D.pistas(__ivm.grupo).find((x) => x.titulo === "O sino tocou"); return [p.x, p.y]; });
const pin = await pg.locator(`.ivm-alfinete[data-alfinete]`).nth(6).boundingBox();
const alvo = await pg.locator('.ivm-peca').filter({ hasText: "Taverna do Corvo" }).boundingBox();
const antes = await pg.evaluate(() => __ivm.D.fios(__ivm.grupo).length);
await pg.mouse.move(pin.x + 8, pin.y + 8); await pg.mouse.down(); await pg.mouse.move(alvo.x + 70, alvo.y + 140, { steps: 10 }); await pg.mouse.up();
await pg.waitForTimeout(200);
resultado.fios = [antes, await pg.evaluate(() => __ivm.D.fios(__ivm.grupo).length)];
await abrir("vista=colunas");
const carta = pg.locator('.ivm-cartao:has(h5:text-is("Lady Morwen"))');
await carta.dragTo(pg.locator('.ivm-coluna[data-coluna="teorias"] .ivm-lista'));
await pg.waitForTimeout(200);
resultado.coluna = await pg.evaluate(() => __ivm.D.pistas(__ivm.grupo).find((x) => x.titulo === "Lady Morwen").coluna);
/* enviar ao grupo: botão no bilhete (menu Copiar/Mover) e arrastar até a aba */
await abrir("vista=mural&painel=meu");
await pg.screenshot({ path: `${saida}/meu-painel.png` });
await pg.locator('.ivm-bilhete:has-text("Foi o tesoureiro") .ivm-enviar').click();
await pg.waitForTimeout(150);
await pg.screenshot({ path: `${saida}/enviar-menu.png` });
await pg.locator('.ivm-menu button', { hasText: "Mover para" }).click();
await pg.waitForTimeout(250);
resultado.mover = await pg.evaluate(() => [__ivm.D.pistas(__ivm.meuLia).some((p) => p.titulo.startsWith("Foi o")), __ivm.D.pistas(__ivm.grupo).some((p) => p.titulo.startsWith("Foi o"))]);
const t2 = await pg.locator('.ivm-bilhete:has-text("Morwen protege")').boundingBox();
const aba = await pg.locator('.ivm-aba', { hasText: "Painel do grupo" }).boundingBox();
await pg.mouse.move(t2.x + 60, t2.y + 50); await pg.mouse.down(); await pg.mouse.move(aba.x + 40, aba.y + 12, { steps: 12 }); await pg.mouse.up();
await pg.waitForTimeout(200);
await pg.locator('.ivm-menu button', { hasText: "Copiar para" }).click();
await pg.waitForTimeout(250);
resultado.arrastarAba = await pg.evaluate(() => [__ivm.D.pistas(__ivm.meuLia).some((p) => p.titulo.startsWith("Morwen protege")), __ivm.D.pistas(__ivm.grupo).some((p) => p.titulo.startsWith("Morwen protege"))]);
await abrir("vista=colunas&painel=meu");
await pg.locator('.ivm-cartao-bilhete:has-text("Morwen protege")').dragTo(pg.locator('.ivm-aba', { hasText: "Painel do grupo" }));
await pg.waitForTimeout(150);
resultado.menuNaAbaColunas = await pg.locator('.ivm-menu button').count();
/* missão: o Mestre vê escondida; o jogador vê liberada e copia uma pista para o painel dele */
await abrir("vista=mural&painel=missao&usuario=Mestre");
await pg.screenshot({ path: `${saida}/missao-mestre.png` });
resultado.abasLiaEscondida = await (async () => { await abrir("vista=mural&painel=missao"); return pg.locator(".ivm-aba-missao").count(); })();
await abrir("vista=mural&painel=missao&missao=ver");
await pg.locator('.ivm-peca:has-text("Mapa do farol") .ivm-enviar').click();
await pg.waitForTimeout(150);
await pg.screenshot({ path: `${saida}/missao-jogador.png` });
await pg.locator('.ivm-menu button', { hasText: "Meu painel" }).first().click();
await pg.waitForTimeout(250);
resultado.copiouDaMissao = await pg.evaluate(() => __ivm.D.pistas(__ivm.meuLia).some((p) => p.titulo === "Mapa do farol"));
resultado.liaEditaMissao = await pg.locator(".ivm-raiz.ivm-editavel").count();
/* v0.2.0: quem vê o caso (selo na barra) e casos do Mestre */
await abrir("vista=mural&usuario=Mestre");
await pg.screenshot({ path: `${saida}/acesso-todos.png` });
await abrir("vista=mural&usuario=Mestre&caso=mestre");
await pg.screenshot({ path: `${saida}/acesso-mestre.png` });
await abrir("vista=mural&usuario=Mestre&caso=alguns");
await pg.screenshot({ path: `${saida}/acesso-alguns.png` });
resultado.selos = await pg.evaluate(() => [...document.querySelectorAll(".ivm-acesso")].map((e) => e.className + " | " + e.textContent.trim()));
resultado.casosBruno = await (async () => { await abrir("vista=mural&usuario=Bruno"); return pg.locator("select[data-acao=caso] option").allTextContents(); })();
resultado.casosLia = await (async () => { await abrir("vista=mural&usuario=Lia"); return pg.locator("select[data-acao=caso] option").allTextContents(); })();
await abrir("vista=mural&usuario=Mestre&dialogo=acesso");
await pg.screenshot({ path: `${saida}/dialogo-acesso.png` });
await abrir("vista=mural&usuario=Mestre&dialogo=caso");
await pg.locator(".ivm-previa-dialogo input[name=nome]").fill("Roubo no templo");
await pg.locator(".ivm-previa-dialogo input[name=modo][value=mestre]").check();
await pg.screenshot({ path: `${saida}/dialogo-caso.png` });
await pg.locator(".ivm-previa-dialogo button[type=submit]").click();
await pg.waitForTimeout(300);
resultado.novoCasoMestre = await pg.evaluate(() => { const c = __ivm.D.casos(__ivm.mestre).filter((x) => x.nome === "Roubo no templo"); return c.map((x) => [__ivm.D.acessoCaso(x).modo, x.pessoais.length]); });
/* janela de criar pista */
await abrir("vista=mural&dialogo=pista");
await pg.screenshot({ path: `${saida}/criar-vazia.png` });
await pg.locator(".ivm-previa-dialogo label.ivm-tipo:has(input[value=local])").click();
await pg.locator(".ivm-previa-dialogo input[name=titulo]").fill("Cais do Norte");
await pg.locator(".ivm-previa-dialogo textarea[name=desc]").fill("Pegadas molhadas levam do cais até o farol.");
await pg.locator(".ivm-previa-dialogo [data-ivm=agora]").click();
await pg.waitForTimeout(150);
await pg.screenshot({ path: `${saida}/criar-preenchida.png` });
resultado.colunaDoTipo = await pg.locator(".ivm-previa-dialogo select[name=coluna]").inputValue();
resultado.textoData = await pg.locator(".ivm-previa-dialogo .ivm-data-texto").textContent();
await pg.locator(".ivm-previa-dialogo button[type=submit]").click();
await pg.waitForTimeout(300);
resultado.criada = await pg.evaluate(() => { const p = __ivm.D.pistas(__ivm.grupo).find((x) => x.titulo === "Cais do Norte"); return p && [p.tipo, p.coluna, !!p.quando]; });
await abrir("vista=mural&dialogo=pista");
await pg.locator(".ivm-previa-dialogo label.ivm-tipo:has(input[value=bilhete])").click();
await pg.locator(".ivm-previa-dialogo input[name=titulo]").fill("Foi o tesoureiro!");
await pg.locator(".ivm-previa-dialogo textarea[name=desc]").fill("Ele tinha a chave do farol.");
await pg.screenshot({ path: `${saida}/criar-bilhete.png` });
await abrir("vista=mural&dialogo=editar");
await pg.screenshot({ path: `${saida}/editar-pista.png` });
console.log(JSON.stringify({ resultado, erros }, null, 1));
await b.close();

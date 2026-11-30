# GEMOP — orientações para o Claude

Projeto da SEGEP (Secretaria Executiva de Gestão de Pessoas, Prefeitura do Jaboatão dos Guararapes).
O usuário fala português e não é programador: respostas em português, sem jargão, com passos práticos.

## O que existe

Dois programas usam as mesmas planilhas e o mesmo `js/dados.js`: o Requerimento do Servidor e as **Portarias**.

- **Requerimento do Servidor** ("Dados do Servidor"): página `index.html` + `js/app.js` (tela e folha A4)
  + `js/dados.js` (regras de extração, funções puras). Detalhes das regras no `README.md`.
- **Portarias**: `portarias.html` + `js/portarias-app.js` (tela) + `js/portarias.js` (modelos e regras, funções puras;
  cada modelo = campos + texto, é só incluir em `TIPOS`). Usa só a FichaContabilis. `Portarias.bat` → `servidor.ps1`
  com `-Pagina portarias.html` (porta própria, 8790+). Cada tipo tem `grupo` (assunto no seletor). Construtores: `pedidoSobre` (pedido com tabela e caixa "Indeferida") e
  `atoIndividual` (considerandos + um artigo por servidor); `unico: true` = usa só o 1º servidor; `funcaoGratificada` (FGS/FAS, campo `selecao` Conceder/Dispensar por servidor; tipo com `preambulo` próprio). Lista completa no README.
  Vários servidores por portaria (`servidores[]`; campos `porServidor`); a folha das Portarias cresce e quebra em várias páginas.
- Visual das Portarias (`portarias.html`): redesign "Prefeitura" vindo do Claude Design (barra superior amarela com marca, cartões de etapa, fonte Nunito Sans em `assets/fonts`, imagens `assets/topo-*`). Para mudar o visual, edite o CSS dessa página; os ids dos elementos são usados por `js/portarias-app.js`.
- Saídas da folha das Portarias: imprimir/PDF, **Copiar texto** (HTML com tabelas simples + texto) e **Baixar Word** (`js/docx.js` monta o .docx e o zip à mão, sem bibliotecas; a tela lê o texto da folha, inclusive as edições).
- **Importar do processo SEI** (Portarias; reconhece o assunto sozinho: licença prêmio e exoneração a pedido; os outros aparecem como "assunto não reconhecido"; cada novo assunto = função `lerXxx` em `js/sei.js` + `montarXxxDoSei` na tela): `js/zip.js` (lê o .zip) + `js/sei.js` (funções puras: lê Ficha Funcional e despachos .html, sugere decisão, decênio, período, fundamento) + cartão "Importar do processo SEI" em `js/portarias-app.js`. Regras validadas em processos reais: 30 dias por mês (fim = início + 30×meses − 1); decênio = o mais antigo com menos de 6 meses gozados (sugestão, o usuário confere); decisão = último despacho com DEFIRO/INDEFIRO; o fundamento do indeferimento é esse despacho (tipo, nº SEI e secretaria do cabeçalho). Exoneração: a "Informação" da UGEP (HTML) traz nome, matrícula, data pedida e condições. Só os .html; PDFs são ignorados. Testes em `tests/sei.test.js` usam documentos INVENTADOS; processos reais nunca entram no repositório.
- **Portarias dentro do SEI** (`sei/portarias-sei.user.js`, Tampermonkey; instruções em `sei/LEIA-ME.md`): abre `dist/portarias-embutida.html` (a página de Portarias em arquivo único, gerada por `build_standalone.py`) num iframe do SEI, lê o processo pela árvore e cria o documento "Portaria" pelas telas do SEI (tipo → cadastro Público → editor CKEditor 4), sem assinatura, com Excluir. A conversa painel↔script é por `postMessage` (`iniciarEmbutido()` em `js/portarias-app.js`). O script também lê PDFs com camada de texto (pdf.js via `@require`; o texto vira HTML simples e entra nas mesmas regras); PDF digitalizado não é lido (sem OCR). Assuntos sem leitura completa usam `SeiProcesso.reconhecerGeral` (js/sei.js: sugere o tipo por palavras no tipo/título/texto e acha o servidor por interessado, matrícula, CPF ou nome; só sugere, o usuário confere; testes em `tests/sei.test.js`). **Ao mudar `js/` ou `portarias.html`, regenerar `dist/portarias-embutida.html`.**
- **Impedimentos da licença prêmio** (`js/afastamentos.js`, funções puras; testes em `tests/afastamentos.test.js`, dados inventados): a FichaContabilis pode ter uma aba `AFASTAMENTO`/`AFASTAMENTOS` (colunas Matricula, Inicio, Fim, Afastamento, Afastamento_SEFIP; datas em texto dd/mm/aaaa, `31/12/9999` = em aberto; tem >100 mil linhas, então `js/planilhas.js` a deixa de fora da leitura e só a lê sob demanda, quando há servidor numa portaria de licença prêmio). Por código do tipo: impedem 507, 520, 691 (sem vencimentos), 605, 669 (acompanhar cônjuge), 675 (suspensão), 516 (inquérito/processo administrativo) e 602 (reclusão), estes dois SÓ se estiverem em andamento (o que já terminou não conta); 509 (doença na família) só se passar de 30 dias; "confira" 518, 519, 621, 618, 613; o resto não impede. O decênio recomeça no último dia do impedimento. A tela só AVISA (cartão de avisos) e a folha ganha um parágrafo "Observação" editável antes do Art. 2º; faltas injustificadas não constam da aba. Não ler a coluna CID (dado de saúde). `situacao()` calcula os decênios do servidor pela admissão (impedimento encerrado recomeça no último dia), o gozo pelos registros `513 - LICENCA PREMIO` (dias ÷ 30, arredondado; preenche o decênio mais antigo primeiro, 6 meses cada) e se tem direito; a tela mostra o quadro "Licença prêmio (estimativa pela planilha)" em cada servidor, com os botões "Usar este decênio" e "Marcar Indeferida", "Usar" em cada linha (escolher outro decênio) e a caixa "desconsiderar" (tira o decênio da conta e passa o gozo para o seguinte; guardado só na sessão) (nada é preenchido sozinho). **REGRA: o que está no processo do SEI sempre vale mais que a planilha**: se algum processo lido trouxe a Ficha Funcional do servidor (ou o documento "Licença-Prêmio" do Núcleo; `SeiProcesso.lerFicha`), o quadro usa os decênios, o gozo e o saldo dela (`A.deFicha`), inclusive ciclo aquisitivo ajustado (ex.: 1993/2003 apesar de admissão em 1988) e a frase "NÃO RESPONDE À INQUÉRITO ADMINISTRATIVO" (`aplicarInquerito`); a planilha só confere impedimentos (e serve de estimativa quando não há Ficha, como ao inserir o servidor à mão).
- **Leitura de planilhas** compartilhada: `js/planilhas.js` (`.xlsx`, pasta, servidor local).
- **Aplicativo local**: `Requerimento.bat` → `servidor.ps1` (Windows PowerShell 5.1, sem instalação; atende só
  127.0.0.1, entrega a página e as planilhas da pasta `planilhas/` ou do caminho em `pasta.txt`).
- **Versão online das Portarias** (opcional): `js/google.js` + `js/google-config.js` (3 códigos públicos; em branco = desligada). Só em `https`: entrar com Google, escolher a planilha no Drive (Picker, escopo `drive.file`) e ler com a conta da pessoa; nada fica em servidor. Com `arquivoId` preenchido a planilha é fixa (escopo `drive.readonly`; o site abre em `entrar.html`, o login leva às Portarias sem o quadro de carregar; `vercel.json` aponta `/` para `entrar.html`); vazio = escolhe no Drive. Passo a passo em `COMO-PUBLICAR-ONLINE.md`; `.vercelignore`/`vercel.json` para publicar. Não testável aqui com o Google de verdade (testes usam um Google simulado).
- **Versão em arquivo único**: `python3 build_standalone.py saida.html [requerimento|portarias]` embute scripts, logo e fontes.

## Planilhas (exportadas do sistema de RH; contêm dados pessoais — nunca versionar)

- **FichaContabilis** (antigo "INDICE CEDIDOS SAD"): aba `SERVIDORES`, colunas `nu_matricula`, `nm_Funcionario`,
  `nu_cpfFunc`, `dt_nascimento`, `dt_admissao` (datas como número serial do Excel), `nm_cargo`, `nm_nivel`,
  `fl_situacaoAtual`, `nm_localTrabalho`, `vl_salario`, `dt_anoMes`. Vale o arquivo mais recente.
- **relFichaCadastralCompleta** (pode haver várias, ex. `...GABINETE`; todas com `FichaCadastral` no nome são
  somadas, e o servidor repetido vem do arquivo mais recente): abas `Servidores`, `Lotacoes`, `Afastamentos`,
  `Ferias`, `Faltas`. A ligação entre as planilhas é a matrícula (9 dígitos com zeros à esquerda).
- Ao reaproveitar a leitura em outro programa (ex.: Portarias), use `js/dados.js` (`montarBase`, `paraData`,
  `formatarMatricula`, `formatarCPF`, `combinarFichas` etc.) em vez de reescrever.

## Como trabalhar

- Testes: `node --test` (regras em `tests/dados.test.js` e `tests/portarias.test.js`; usar só dados inventados). Teste também no navegador (Playwright/Chromium estão
  disponíveis) e confira que a folha cabe em **uma página A4** para todos os servidores.
- Nunca commitar `.xlsx`, `.pdf` ou dados de servidores (o `.gitignore` já bloqueia).
- Ao terminar uma mudança: gerar o zip do app local
  (`git archive --format=zip --prefix="Requerimento do Servidor/" HEAD Requerimento.bat Portarias.bat servidor.ps1 pasta.txt index.html portarias.html entrar.html js vendor assets planilhas README.md COMO-PUBLICAR-ONLINE.md vercel.json .vercelignore`)
  e os arquivos únicos (`requerimento` e `portarias`), e enviar ao usuário.

# 🗺️ Ferramenta de Regionalização - CLIC Geografia

Aplicação web interativa para ensino de regionalização de continentes usando programação visual com Blockly. A tela inicial escolhe o que regionalizar: a sala de aula (respostas de um Google Forms) ou um continente (América, Europa, Ásia, África ou Oceania).

## 📁 Estrutura do Projeto

```
📦 ferramente-de-geografia/
├── 📄 index.html                 # Página única: tela inicial e app Vue (painéis de dados, blocos e mapa)
├── 📂 src/
│   ├── 📄 continentes.js        # Catálogo dos continentes (arquivos, coluna inicial, ordem das regiões)
│   ├── 📄 sala.js               # Sala de aula: leitura da planilha do Forms, tabela e regiões sobre o desenho da sala
│   ├── 📂 components/            # Componentes Vue
│   │   └── BlocklyPanel.js      # Painel de programação visual
│   ├── 📂 utils/
│   │   ├── ordenacao.js         # Ordenação dos países (tabela e laço)
│   │   ├── padroes.js           # Padrões (hachuras) do bloco "Desenhar"
│   │   └── som.js               # Notas e som do bloco "Tocar nota"
│   ├── 📂 assets/
│   │   ├── 📂 data/             # Dados JSON, um par por continente
│   │   │   ├── america_paises.json / america_iso.json
│   │   │   ├── europa_paises.json / europa_iso.json
│   │   │   ├── asia_paises.json / asia_iso.json
│   │   │   ├── africa_paises.json / africa_iso.json
│   │   │   └── oceania_paises.json / oceania_iso.json
│   │   └── 📂 svg/              # Mapas SVG, um por continente
│   │       ├── sala.svg         # Desenho da sala de aula (lousa, mesa, 6x6 carteiras)
│   │       ├── america.svg
│   │       ├── europa.svg
│   │       ├── asia.svg
│   │       ├── africa.svg
│   │       └── oceania.svg
│   └── 📂 styles/
│       ├── colors.css           # Paleta de cores (variáveis CSS)
│       └── main.css             # Estilos globais
├── 📂 ferramentas/               # Conversores (planilha -> JSON, SVG bruto -> mapa da ferramenta)
│   ├── converter_tabela.py
│   ├── converter_mapa.py
│   └── converter_mapa.js
└── 📂 fontes/<continente>/       # Arquivos brutos (xlsx, svg) e a configuração da conversão de cada continente
```

## 🛠️ Tecnologias

- **Vue 3** - Framework JavaScript reativo
- **Blockly** - Programação visual
- **CSS3** - Estilização
- **SVG** - Mapas vetoriais

## 🚀 Como usar

1. Inicie um servidor HTTP local:
   ```bash
   python3 -m http.server 8000
   ```

2. Acesse no navegador:
   ```
   http://localhost:8000
   ```
   A tela inicial escolhe o continente; `http://localhost:8000/?continente=america` abre a ferramenta direto (link para os alunos).

### Sala de aula

`?continente=sala` regionaliza a própria turma (Aula 01 da sequência). O professor cria um Google Forms com a
pergunta "Onde você está sentado?" em grade de múltipla escolha (linhas Frente, Centro e Fundo; colunas Esquerda
e Direita) e perguntas numéricas sobre a sala (quantas canetas no estojo...), vincula as respostas a uma
planilha, compartilha a planilha como "Qualquer pessoa com o link" e cola o link na ferramenta (também aceita
um CSV). A pergunta de posição também pode ser uma coluna simples com respostas como "Frente esquerda".

A sala tem seis regiões (três fileiras por dois lados), e cada uma é uma linha da tabela, como um país:
quantidade de alunos e, para cada pergunta numérica, a soma das respostas ("Quantas canetas...?" vira
"Número de Canetas"). O laço "para cada região" pinta os
retângulos de borda arredondada que `src/sala.js` acrescenta, atrás das carteiras, ao desenho da sala
(`src/assets/svg/sala.svg`). Data/hora, nome e e-mail nunca entram. Quem marca mais de um lugar
conta só no primeiro (com aviso). "Atualizar respostas" relê a planilha; o projeto baixado guarda as respostas
e o link.

### Acrescentar um continente

1. `src/assets/svg/<id>.svg` — cada país é um elemento com `id` igual ao código ISO de 2 letras, em minúsculas
   (grupo `<g>` quando o país tem ilhas; círculo para países sem forma visível). Lagos ficam no grupo `#lakes`.
2. `src/assets/data/<id>_paises.json` — lista de objetos, uma chave por coluna da tabela, sempre com `"País"`.
3. `src/assets/data/<id>_iso.json` — nome do país → código ISO.
4. Entrada em `src/continentes.js` com `disponivel: true`, a coluna inicial, a ordem própria das regiões e (se preciso) os ids a ocultar do mapa.

Os arquivos 1–3 são gerados a partir dos brutos em `fontes/<id>/` (precisa de `openpyxl` e do Google Chrome):

```bash
python3 ferramentas/converter_tabela.py <id> "fontes/<id>/planilha.xlsx"   # usa fontes/<id>/tabela.config.json
python3 ferramentas/converter_mapa.py <id> "fontes/<id>/mapa-bruto.svg"    # usa fontes/<id>/mapa.config.js
```

Os cartões da tela inicial mostram uma miniatura de cada mapa, regionalizada pela coluna que o mapa
abre por padrão (na sala, as carteiras de cada região), com cores sorteadas a cada visita, sem repetir
cor no mesmo mapa. São SVGs simplificados (contornos reduzidos ao tamanho da miniatura), com um
`<path class="r0">`, `"r1"`... por região, guardados em `src/assets/miniaturas/miniaturas.js`; a tela
inicial carrega esse módulo e pinta cada região pelas variáveis `--r0`, `--r1`...
Depois de criar ou mudar um mapa, gere de novo:

```bash
python3 ferramentas/gerar_miniaturas.py [id ...]    # sem ids: todos os mapas
```

Lagos que no mapa são buracos (o espaço entre os países, como os Grandes Lagos da África) mostram o
fundo branco. `ferramentas/gerar_lagos.py <id>` acha esses buracos e grava a água em `src/lagos/<id>.js`,
que o `prepararMapa` do mapa põe atrás dos países (veja a África em `src/continentes.js`).

O Brasil (`?continente=brasil`) segue o mesmo esquema: cada estado é uma linha (chave `"País"`, com
"Estado" no cabeçalho) e o id no mapa é a sigla da UF em minúsculas. Os dados vieram em JSON
(`fontes/brasil/estados.json`), não em planilha, e o mapa foi convertido com `fontes/brasil/mapa.config.js`.

O conversor de mapa limpa o SVG do Inkscape, renomeia/agrupa os países conforme a configuração, classifica os
caminhos sem nome em lago (dentro de um país) ou ilha (atribuída ao país mais próximo) e imprime um relatório
para conferência. As configurações da Europa e da Ásia servem de exemplo.

## 🎯 Funcionalidades

### ✅ Implementado
- Tela inicial de escolha do continente (cartões; continentes ainda sem dados aparecem "em breve")
- Interface com 3 painéis (Dados, Blockly, Mapa); botão com o nome do continente volta à tela inicial
- Tabela com os 27 estados do Brasil, 35 países da América, 50 da Europa, 50 da Ásia, 54 da África
  e 14 da Oceania (cada mapa com as suas colunas). Países sem forma visível no mapa aparecem como pontos: Mônaco,
  San Marino e Vaticano na Europa; Singapura e Timor-Leste na Ásia; os cinco insulares da África e
  os dez insulares da Oceania têm um círculo. Taiwan, a Caxemira, o Saara Ocidental e territórios
  fora da tabela ficam cinza.
- **Três modelos** (botões "Modelo 1", "Modelo 2" e "Modelo 3", acima das categorias
  de blocos): cada um guarda uma regionalização, com os seus próprios blocos. Trocar
  de modelo limpa o mapa. Cada condição escolhe a sua coluna.
- **Comparar** (botão ⚖️ no painel do mapa): dois mapas lado a lado, cada um com um
  seletor de modelo e os próprios botões de executar. Precisa de pelo menos dois
  modelos com blocos.
- Tabela da esquerda com o nome do país e **duas colunas**: o menu (▾) no
  cabeçalho de cada uma escolhe qual coluna aparece ali (escolher a que está do
  outro lado troca as duas de lugar).
- Biblioteca de blocos em categorias, em abas no topo do workspace:
  - **Geral** (amarelo, com texto preto): "se ⬚ então", num amarelo mais
    escuro, com encaixe para uma condição (como no Scratch; sem condição não
    executa), e as ações:
    - "Pintar [cor]": a cor do país (camada de baixo).
    - "Desenhar [padrão]": listras diagonais, listras horizontais, bolinhas,
      xadrez ou cruzado, sempre em preto, por cima da cor. Com cor para um
      critério e padrão para outro, o aluno compara duas regionalizações no
      mesmo mapa. Um país tem no máximo um padrão (o último vale).
    - "Tocar nota [♪]": toca uma nota da escala de Dó a Dó quando o laço passa
      pelo país (dentro de um "se", ouve-se quais países atendem à condição).
      A nota se escolhe num teclado colorido que toca cada tecla ao clicar. O
      som é sintetizado pelo navegador (`src/utils/som.js`), sem arquivos.
  - **Categórico** (laranja): "[coluna] = [valor]" e "[coluna] ≠ [valor]",
    só com as colunas de texto; o menu de valores mostra apenas os valores da
    coluna escolhida.
  - **Numérico** (azul): "[coluna] [> < = ≠] [número]" e "[coluna] entre [ ]
    e [ ]" (limites inclusos, em qualquer ordem), só com as colunas numéricas.
    Números aceitam vírgula. Valores ausentes nunca satisfazem uma condição
    (nem o ≠).
- Blocos soltos, fora do "para cada país", ficam desabilitados (apagados) e não
  executam; ao encaixar, voltam ao normal
- Bloco de iteração "para cada país" com animação de varredura e slider de velocidade
- Tabela ordenável pelos cabeçalhos (clique fora do menu: nome do país ou
  uma das duas colunas, crescente/decrescente; Região usa a ordem Norte,
  Central, Sul). A ordem da tabela é a ordem em que o laço pinta o mapa.
- Legenda automática (uma linha por cor e por padrão, com as condições que
  levam a eles; os padrões são definidos em `src/utils/padroes.js`) e
  tooltip do mapa com os valores das colunas usadas
- Passar o mouse numa linha da tabela destaca o país no mapa; clicar
  seleciona o país e dá zoom nele
- Botão Parar / Resetar

- Baixar/abrir projeto: botões no painel Blockly salvam em um `.json` os
  blocos dos três modelos, as duas colunas da tabela, a ordenação e o continente, e
  reabrem esse arquivo depois (ou em outro computador). Abrir um projeto de
  outro continente troca de continente antes de abrir. O formato está na
  versão 5: os das versões 3 e 4 (um workspace só) abrem no Modelo 1; projetos das versões 1 e 2 (um workspace por coluna, com os "se"
  antigos) abrem sem os blocos; os das versões 1 a 3 abrem com a coluna que
  estava em exibição como a primeira da tabela, com a ordenação dela.

### 🔜 Próximas features
- Persistência automática no navegador (localStorage)

## 📚 Sequência Didática

Baseado na sequência interdisciplinar de Geografia do CLIC para 8º ano:
- **Aula 01-02**: Regionalização e critérios
- **Aula 03-04**: Leitura computacional e criação de visualizações
- **Aula 05-06**: Reflexão e apresentação

## 👨‍💻 Desenvolvimento

Estrutura modular com componentes separados para facilitar manutenção e expansão.

---

**Desenvolvido para CLIC - Teachers College, Columbia University**

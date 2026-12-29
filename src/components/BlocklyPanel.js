import { compararValores } from '../utils/ordenacao.js';
import { termosDo } from '../continentes.js';
import { PADROES, nomeDoPadrao, amostraDoPadrao } from '../utils/padroes.js';
import { NOTAS, notaPorId, tocarNota } from '../utils/som.js';

const { markRaw } = Vue;

// Tema do workspace com as cores do app (colors.css): fundo do painel
// em cinza-claro, biblioteca de blocos em branco e marcadores em
// azul-escuro. As cores dos blocos ficam em cada bloco (setColour).
// Cores dos blocos: laço em verde (um tom mais escuro que o verde da
// paleta do app, #5FA56C, do botão de executar), "se" e "pintar" (categoria Geral) em amarelo e as
// condições que encaixam no "se": a categórica em laranja e a numérica
// em azul. As categorias da biblioteca usam a cor dos seus blocos.
const COR_BLOCO_LACO = '#4A8A56';
const COR_BLOCO_NUMERICO = '#5369AB';
const COR_BLOCO_GERAL = '#E3C15E';
// O "se" fica num amarelo um pouco mais escuro, para se distinguir das
// ações da mesma categoria
const COR_BLOCO_SE = '#C9A53E';
const COR_BLOCO_CONDICAO = '#C8613D';

// Precedência do gerador de JavaScript do Blockly (ORDER_ATOMIC e
// ORDER_NONE), para os blocos de condição e o "se"
const ORDEM_ATOMICA = 0;
const ORDEM_NENHUMA = 99;

// Operadores do bloco de condição numérica: [texto no bloco, valor]
const OPERADORES = [['>', '>'], ['<', '<'], ['=', '='], ['≠', '!=']];

// Quantos modelos (regionalizações guardadas lado a lado) há no painel
const TOTAL_MODELOS = 3;

let temaClicCache = null;
function temaClic() {
    if (!temaClicCache) {
        temaClicCache = Blockly.Theme.defineTheme('clic', {
            base: Blockly.Themes.Classic,
            componentStyles: {
                workspaceBackgroundColour: '#F5F5F5',
                toolboxBackgroundColour: '#FFFFFF',
                flyoutBackgroundColour: '#FFFFFF',
                flyoutOpacity: 1,
                scrollbarColour: '#A8A8A8',
                scrollbarOpacity: 0.5,
                insertionMarkerColour: '#405B7C',
                insertionMarkerOpacity: 0.3,
                markerColour: '#405B7C',
                cursorColour: '#D87550'
            }
        });
    }
    return temaClicCache;
}

export default {
    name: 'BlocklyPanel',
    // paises: já na ordem da tabela; é a ordem em que o laço "para cada
    // país" percorre (e pinta) os países. Os blocos de condição tiram
    // deles as colunas e os valores dos seus menus.
    // continente: entrada de src/continentes.js, para o botão de voltar
    // à tela inicial (mostra o continente atual).
    // rotulosColunas: coluna -> nome mostrado, quando difere do nome da
    // coluna (como no seletor da tabela).
    // Há três modelos (botões acima das categorias), cada um com o seu
    // programa, para guardar regionalizações diferentes. O workspace do
    // Blockly é um só e mostra o modelo escolhido; os blocos dos outros
    // ficam em estados. Nenhum depende da coluna em exibição na tabela:
    // cada condição escolhe a sua coluna.
    props: ['paises', 'continente', 'rotulosColunas'],
    // baixar-projeto / abrir-projeto: os botões ficam aqui, mas quem monta
    // e aplica o arquivo é o App (que também guarda a ordenação e a coluna).
    // trocar-continente: botão de voltar à tela inicial (o App decide).
    // trocar-modelo: outro modelo entrou em exibição (o App limpa o mapa).
    emits: ['baixar-projeto', 'abrir-projeto', 'trocar-continente', 'trocar-modelo'],
    data() {
        return {
            // markRaw ao atribuir: o workspace do Blockly NAO pode virar
            // um Proxy reativo do Vue (veja criarWorkspace)
            workspace: null,
            // Modelo em exibição (índice, a partir de 0)
            modelo: 0,
            totalModelos: TOTAL_MODELOS
        };
    },
    created() {
        // Blocos de cada modelo (JSON do Blockly; null: vazio). O do modelo
        // em exibição só é atualizado ao guardar (guardarModelo). Fora do
        // data(): não precisa ser reativo
        this.estados = Array(TOTAL_MODELOS).fill(null);
    },
    template: `
        <div class="panel blockly-panel">
            <div class="painel-cabecalho blockly-titulo">
                <button class="btn-contorno btn-continentes" @click="$emit('trocar-continente')" title="Voltar à escolha de continente">{{ continente.nome }}</button>
                <span class="projeto-botoes">
                    <button class="btn-contorno" @click="$emit('baixar-projeto')" title="Salva os blocos dos três modelos em um arquivo .json">💾 Baixar projeto</button>
                    <button class="btn-contorno" @click="$refs.arquivo.click()" title="Carrega um arquivo .json salvo com o botão Baixar">📂 Abrir projeto</button>
                    <input type="file" accept=".json,application/json" ref="arquivo" hidden @change="escolherArquivo">
                </span>
            </div>
            <div class="modelos" role="group" aria-label="Modelos de regionalização">
                <button v-for="n in totalModelos" :key="n" class="btn-contorno" :class="{ ativo: modelo === n - 1 }" :aria-pressed="modelo === n - 1" @click="trocarModelo(n - 1)" :title="'Mostra os blocos do Modelo ' + n + ' (cada modelo guarda uma regionalização)'">Modelo {{ n }}</button>
            </div>
            <div id="blocklyDiv" class="blockly-workspace"></div>
        </div>
    `,
    mounted() {
        setTimeout(() => {
            this.inicializarBlockly();
        }, 500);

        // Expor método de resize globalmente
        window.resizeBlockly = () => {
            if (this.workspace) {
                Blockly.svgResize(this.workspace);
            }
        };
    },
    methods: {
        // Nome da coluna nos menus dos blocos e na legenda do mapa
        rotuloColuna(coluna) {
            return (this.rotulosColunas && this.rotulosColunas[coluna]) || coluna;
        },
        // Colunas dos dados que os blocos de condição podem usar: todas,
        // exceto o nome do país e as coordenadas do mapa (uso interno),
        // separadas em numéricas e de texto
        colunasDoTipo(numericas) {
            if (!this.paises.length) return [];
            return Object.keys(this.paises[0])
                .filter(c => c !== 'País' && !c.startsWith('Coordenada'))
                .filter(c => this.paises.some(p => typeof p[c] === 'number') === numericas);
        },
        inicializarBlockly() {
            // Limpar definições anteriores se existirem
            const tipos = ['iniciar_programa', 'pintar', 'desenhar', 'tocar_nota', 'se', 'condicao_texto', 'condicao_texto_diferente', 'condicao_numero', 'condicao_entre'];
            for (const tipo of tipos) {
                delete Blockly.Blocks[tipo];
                if (Blockly.JavaScript) delete Blockly.JavaScript[tipo];
            }

            // Paleta do bloco de pintar: grade de 9 linhas (uma por
            // matiz) x 7 colunas (do claro ao escuro), no seletor de cor
            // do Blockly (FieldColour). Sem cinzas: o cinza é a cor dos
            // países ainda não pintados no mapa.
            const PALETA = [
                // vermelhos
                '#f5c6c6', '#f07070', '#e83c2c', '#c82e1e', '#a21c10', '#7c1408', '#4b0804',
                // laranjas
                '#f9cfa5', '#f3a170', '#ef8c34', '#ee7b2c', '#c76b1e', '#a45614', '#7a3c0c',
                // amarelos / marrons
                '#fdfd9e', '#fefe7c', '#f5d670', '#f7cc3e', '#d9a83c', '#a8762f', '#6c3a30',
                // amarelos / oliva
                '#fdfdca', '#fefe7a', '#fefe4e', '#f8d63e', '#baa422', '#7c7c1c', '#3c3c0c',
                // verdes
                '#bcf9a2', '#a2f9a2', '#7cfa5c', '#5cda2c', '#2eaa1c', '#1e7c10', '#0e3c08',
                // cianos / verde-azulados
                '#aafaf8', '#7cfbfb', '#5cdad2', '#4cbaba', '#3c8c8c', '#2c6c6c', '#183c3c',
                // azuis
                '#dafefb', '#a2fbf9', '#5cdafb', '#2c5cfb', '#1c1cfb', '#0c0caa', '#08086c',
                // roxos
                '#dadafb', '#aaaaf5', '#6c6cda', '#7c32fb', '#6c0cda', '#3c1caa', '#2c0c6c',
                // magentas
                '#fbdafb', '#f9a2f9', '#da6cda', '#da3cda', '#aa3caa', '#6c2c6c', '#3c0c3c'
            ];
            const PALETA_COLUNAS = 7;
            const COR_INICIAL = '#e83c2c'; // vermelho
            // "país" nos continentes, "região" na sala de aula
            const termos = termosDo(this.continente);

            // Definir bloco de início do programa: um bloco "C" (loop)
            // que executa os blocos internos uma vez para cada país
            Blockly.Blocks['iniciar_programa'] = {
                init: function() {
                    this.appendDummyInput()
                        .appendField("∞")
                        .appendField(`para cada ${termos.singular}`);
                    this.appendStatementInput("DO");
                    this.appendDummyInput()
                        .appendField("↻");
                    this.setColour(COR_BLOCO_LACO);
                    this.setTooltip(`Executa os blocos internos uma vez para cada ${termos.singular}`);
                    this.setDeletable(false); // Não pode ser deletado
                }
            };

            // Gerador de código para o bloco inicial: envolve os blocos
            // internos em um loop sobre a lista de países. O código gerado
            // é uma função assíncrona que recebe o mapa onde vai pintar
            // (veja MapaPanel.rodar): dele vêm a lista de países (na ordem
            // da tabela daquela coluna), o pintarPais, a espera entre
            // países (pausa do slider de velocidade e, se o aluno pausou,
            // até ele continuar) e o id da execução atual. A cada país o
            // laço confere se ainda é a execução atual (parar/resetar
            // troca o id e encerra o laço) e avisa o mapa qual país está
            // visitando (destaque na tabela). Sem globais, dois mapas podem
            // rodar programas ao mesmo tempo.
            Blockly.JavaScript['iniciar_programa'] = function(block) {
                const corpo = Blockly.JavaScript.statementToCode(block, 'DO');
                if (!corpo.trim()) return '';
                return `(async (mapa) => {\n` +
                       `  const execucaoId = mapa.execucaoId;\n` +
                       `  for (const paisAtual of mapa.paises) {\n` +
                       `    if (mapa.execucaoId !== execucaoId) break;\n` +
                       `    mapa.visitar(paisAtual);\n` +
                       corpo +
                       `    await mapa.esperar();\n` +
                       `  }\n` +
                       `})`;
            };

            // Bloco "Pintar [cor]": pinta o país atual do laço
            Blockly.Blocks['pintar'] = {
                init: function() {
                    const campoCor = new Blockly.FieldColour(COR_INICIAL);
                    campoCor.setColours(PALETA);
                    campoCor.setColumns(PALETA_COLUNAS);
                    this.appendDummyInput()
                        .appendField("Pintar")
                        .appendField(campoCor, "COR");
                    this.setPreviousStatement(true, null);
                    this.setNextStatement(true, null);
                    this.setColour(COR_BLOCO_GERAL);
                    this.setTooltip(`Pinta ${termos.atual} do laço com a cor escolhida`);
                }
            };

            Blockly.JavaScript['pintar'] = function(block) {
                const cor = block.getFieldValue('COR');
                return `mapa.pintarPais(paisAtual['País'], '${cor}');\n`;
            };

            // Bloco "Desenhar [padrão]": desenha o padrão (sempre preto) por
            // cima da cor do país atual do laço. O menu mostra uma amostra
            // de cada padrão.
            Blockly.Blocks['desenhar'] = {
                init: function() {
                    const opcoes = PADROES.map(p => [
                        { src: amostraDoPadrao(p.id), width: 36, height: 24, alt: p.nome },
                        p.id
                    ]);
                    this.appendDummyInput()
                        .appendField("Desenhar")
                        .appendField(new Blockly.FieldDropdown(opcoes), "PADRAO");
                    this.setPreviousStatement(true, null);
                    this.setNextStatement(true, null);
                    this.setColour(COR_BLOCO_GERAL);
                    this.setTooltip(`Cobre ${termos.atual} com o padrão escolhido, em preto, por cima da cor`);
                }
            };

            Blockly.JavaScript['desenhar'] = function(block) {
                const padrao = block.getFieldValue('PADRAO');
                return `mapa.desenharPadrao(paisAtual['País'], '${padrao}');\n`;
            };

            // Campo de nota musical: mostra a nota escolhida; ao clicar, abre
            // um teclado de Dó a Dó (como o seletor de cor do "Pintar").
            // Clicar numa tecla toca a nota e a escolhe; o teclado fica
            // aberto para o aluno experimentar outras, e fecha ao clicar
            // fora.
            class FieldNota extends Blockly.Field {
                constructor(valor, validador) {
                    super(valor, validador);
                    this.SERIALIZABLE = true;
                    this.CURSOR = 'pointer';
                }
                static fromJson(opcoes) {
                    return new FieldNota(opcoes.value);
                }
                doClassValidation_(valor) {
                    return notaPorId(valor) ? valor : null;
                }
                getText_() {
                    const nota = notaPorId(this.getValue());
                    return nota ? `♪ ${nota.nome}` : '';
                }
                showEditor_() {
                    const conteudo = Blockly.DropDownDiv.getContentDiv();
                    conteudo.textContent = '';
                    const teclado = document.createElement('div');
                    teclado.className = 'teclado-notas';
                    const marcar = () => teclado.querySelectorAll('.tecla-nota').forEach(t =>
                        t.classList.toggle('escolhida', t.dataset.nota === this.getValue()));
                    for (const nota of NOTAS) {
                        const tecla = document.createElement('button');
                        tecla.type = 'button';
                        tecla.className = 'tecla-nota';
                        tecla.dataset.nota = nota.id;
                        tecla.style.setProperty('--cor-nota', nota.cor);
                        tecla.title = nota.nome;
                        tecla.innerHTML = `<span class="tecla-nome">${nota.id === 'do2' ? 'Dó' : nota.nome}</span>`;
                        tecla.addEventListener('pointerdown', (e) => {
                            e.preventDefault();
                            tocarNota(nota.id);
                            this.setValue(nota.id);
                            marcar();
                            tecla.classList.add('tocando');
                            setTimeout(() => tecla.classList.remove('tocando'), 180);
                        });
                        teclado.appendChild(tecla);
                    }
                    conteudo.appendChild(teclado);
                    marcar();
                    Blockly.DropDownDiv.setColour('#FFFFFF', '#D5D5D5');
                    Blockly.DropDownDiv.showPositionedByField(this);
                }
            }
            Blockly.fieldRegistry.register('field_nota', FieldNota);

            // Bloco "Tocar nota [♪ nota]": toca a nota quando o laço passa
            // pelo país (dentro de um "se", o aluno ouve quais países
            // atendem à condição)
            Blockly.Blocks['tocar_nota'] = {
                init: function() {
                    this.appendDummyInput()
                        .appendField("Tocar nota")
                        .appendField(new FieldNota('do'), "NOTA");
                    this.setPreviousStatement(true, null);
                    this.setNextStatement(true, null);
                    this.setColour(COR_BLOCO_GERAL);
                    this.setTooltip(`Toca a nota escolhida quando o laço passa por ${termos.atual}`);
                }
            };

            Blockly.JavaScript['tocar_nota'] = function(block) {
                const nota = block.getFieldValue('NOTA');
                return `mapa.tocarNota('${nota}');\n`;
            };

            const panel = this;

            // Campo numérico em formato brasileiro: mostra e aceita vírgula
            // como separador decimal (ponto também é aceito ao digitar).
            // O valor guardado continua sendo um número JS normal.
            class FieldNumeroBR extends Blockly.FieldNumber {
                doClassValidation_(novoValor) {
                    if (typeof novoValor === 'string') {
                        novoValor = novoValor.replace(',', '.');
                    }
                    return super.doClassValidation_(novoValor);
                }
                // Texto exibido no bloco
                getText_() {
                    return this.formatarBR(this.getValue());
                }
                // Texto mostrado na caixa de edição
                getEditorText_(valor) {
                    return this.formatarBR(valor);
                }
                formatarBR(valor) {
                    return valor === null || valor === undefined
                        ? '' : String(valor).replace('.', ',');
                }
            }
            Blockly.fieldRegistry.register('field_numero_br', FieldNumeroBR);

            // Menu cujas opções mudam (colunas e valores vêm dos dados, que
            // na sala mudam ao atualizar as respostas, e os valores dependem
            // da coluna escolhida no mesmo bloco). O FieldDropdown guarda as
            // opções geradas e valida um valor novo contra essa cópia
            // antiga; aqui ele sempre gera as opções de novo antes.
            class MenuDinamico extends Blockly.FieldDropdown {
                doClassValidation_(novoValor) {
                    this.getOptions(false);
                    return super.doClassValidation_(novoValor);
                }
            }

            // Opções do menu de colunas (numéricas ou de texto). O Blockly
            // exige ao menos uma opção.
            const opcoesColunas = (numericas) => {
                const colunas = panel.colunasDoTipo(numericas);
                return colunas.length
                    ? colunas.map(c => [panel.rotuloColuna(c), c])
                    : [['(sem colunas)', '']];
            };

            // Valores únicos de uma coluna de texto, na ordem própria da
            // coluna (ou alfabética). Lê os dados atuais. Respostas vazias
            // (null) não entram.
            const opcoesValores = (coluna) => {
                const valores = [...new Set(panel.paises.map(p => p[coluna]).filter(v => v != null))]
                    .sort((a, b) => compararValores(coluna, a, b))
                    .map(v => [String(v), String(v)]);
                return valores.length ? valores : [['(sem dados)', '']];
            };

            // Bloco "se < >": como o do Scratch, com um encaixe para uma
            // condição; executa os blocos internos só quando a condição
            // vale para o país atual do laço. Sem condição, não executa.
            Blockly.Blocks['se'] = {
                init: function() {
                    this.appendValueInput("COND")
                        .setCheck("Boolean")
                        .appendField("se");
                    this.appendStatementInput("DO")
                        .appendField("então");
                    this.setInputsInline(true);
                    this.setPreviousStatement(true, null);
                    this.setNextStatement(true, null);
                    this.setColour(COR_BLOCO_SE);
                    this.setTooltip(`Executa os blocos internos apenas se a condição encaixada valer para ${termos.atual}`);
                }
            };

            Blockly.JavaScript['se'] = function(block) {
                const condicao = Blockly.JavaScript.valueToCode(block, 'COND', ORDEM_NENHUMA) || 'false';
                const corpo = Blockly.JavaScript.statementToCode(block, 'DO');
                return `if (${condicao}) {\n${corpo}}\n`;
            };

            // Condições de texto "[coluna ▾] = [valor ▾]" e "[coluna ▾] ≠
            // [valor ▾]": o segundo menu mostra só os valores que existem na
            // coluna escolhida no primeiro. Trocar a coluna volta o valor
            // ao primeiro da nova. diferente: o bloco do "≠".
            const blocoCategorico = (diferente) => ({
                init: function() {
                    const bloco = this;
                    const campoColuna = new MenuDinamico(() => opcoesColunas(false), function(nova) {
                        const campoValor = bloco.getField('VALOR');
                        if (campoValor && nova !== this.getValue()) {
                            // O menu de valores lê a coluna do bloco, que só
                            // muda depois desta validação: usa a nova já
                            bloco.colunaNova = nova;
                            try {
                                campoValor.setValue(opcoesValores(nova)[0][1]);
                            } finally {
                                delete bloco.colunaNova;
                            }
                        }
                        return nova;
                    });
                    const campoValor = new MenuDinamico(() => {
                        const coluna = bloco.colunaNova ?? bloco.getFieldValue('COLUNA') ?? opcoesColunas(false)[0][1];
                        return opcoesValores(coluna);
                    });
                    this.appendDummyInput()
                        .appendField(campoColuna, "COLUNA")
                        .appendField(diferente ? "≠" : "=")
                        .appendField(campoValor, "VALOR");
                    this.setOutput(true, "Boolean");
                    this.setColour(COR_BLOCO_CONDICAO);
                    this.setTooltip(diferente
                        ? `Verdadeiro quando ${termos.atual} tem, na coluna escolhida, um valor diferente desse`
                        : `Verdadeiro quando ${termos.atual} tem esse valor na coluna escolhida`);
                }
            });
            Blockly.Blocks['condicao_texto'] = blocoCategorico(false);
            Blockly.Blocks['condicao_texto_diferente'] = blocoCategorico(true);

            Blockly.JavaScript['condicao_texto'] = function(block) {
                const coluna = JSON.stringify(block.getFieldValue('COLUNA'));
                const valor = JSON.stringify(block.getFieldValue('VALOR'));
                return [`(paisAtual[${coluna}] === ${valor})`, ORDEM_ATOMICA];
            };

            // Sem resposta (null, na sala) não conta como diferente, como
            // os valores ausentes no "≠" numérico
            Blockly.JavaScript['condicao_texto_diferente'] = function(block) {
                const coluna = JSON.stringify(block.getFieldValue('COLUNA'));
                const valor = JSON.stringify(block.getFieldValue('VALOR'));
                return [`(paisAtual[${coluna}] != null && paisAtual[${coluna}] !== ${valor})`, ORDEM_ATOMICA];
            };

            // Condição numérica "[coluna ▾] [> < = ≠ ▾] [número]"
            Blockly.Blocks['condicao_numero'] = {
                init: function() {
                    this.appendDummyInput()
                        .appendField(new MenuDinamico(() => opcoesColunas(true)), "COLUNA")
                        .appendField(new Blockly.FieldDropdown(OPERADORES), "OP")
                        .appendField(new FieldNumeroBR(0), "VALOR");
                    this.setOutput(true, "Boolean");
                    this.setColour(COR_BLOCO_NUMERICO);
                    this.setTooltip(`Verdadeiro quando o valor de ${termos.atual} na coluna escolhida obedece à comparação com o número digitado`);
                }
            };

            // Valores ausentes (null, ex.: IDH do Vaticano) viram NaN, que é
            // falso em toda comparação; sem isso null < 5 seria verdadeiro
            // (null vira 0). No "≠" o NaN também fica de fora.
            Blockly.JavaScript['condicao_numero'] = function(block) {
                const coluna = JSON.stringify(block.getFieldValue('COLUNA'));
                const op = block.getFieldValue('OP');
                const valor = Number(block.getFieldValue('VALOR'));
                const v = `Number(paisAtual[${coluna}] ?? NaN)`;
                const codigo = op === '='
                    ? `(${v} === ${valor})`
                    : op === '!='
                        ? `(!Number.isNaN(${v}) && ${v} !== ${valor})`
                        : `(${v} ${op} ${valor})`;
                return [codigo, ORDEM_ATOMICA];
            };

            // Condição numérica "[coluna ▾] entre [número] e [número]",
            // com os limites inclusos
            Blockly.Blocks['condicao_entre'] = {
                init: function() {
                    this.appendDummyInput()
                        .appendField(new MenuDinamico(() => opcoesColunas(true)), "COLUNA")
                        .appendField("entre")
                        .appendField(new FieldNumeroBR(0), "VALOR1")
                        .appendField("e")
                        .appendField(new FieldNumeroBR(0), "VALOR2");
                    this.setOutput(true, "Boolean");
                    this.setColour(COR_BLOCO_NUMERICO);
                    this.setTooltip(`Verdadeiro quando o valor de ${termos.atual} na coluna escolhida está entre os dois números digitados (limites inclusos)`);
                }
            };

            // Funciona mesmo se o aluno digitar os limites na ordem inversa.
            // Valores ausentes viram NaN e ficam de fora.
            Blockly.JavaScript['condicao_entre'] = function(block) {
                const coluna = JSON.stringify(block.getFieldValue('COLUNA'));
                const v1 = Number(block.getFieldValue('VALOR1'));
                const v2 = Number(block.getFieldValue('VALOR2'));
                const v = `Number(paisAtual[${coluna}] ?? NaN)`;
                return [`(${v} >= ${Math.min(v1, v2)} && ${v} <= ${Math.max(v1, v2)})`, ORDEM_ATOMICA];
            };

            // Criar workspace
            this.criarWorkspace();
        },
        // Biblioteca de blocos, em categorias (uma linha de abas acima do
        // workspace; ao clicar, os blocos da categoria aparecem logo
        // abaixo). "Geral" vem primeiro, com o "se" e as ações (pintar,
        // desenhar padrão, tocar nota); depois
        // as condições que encaixam no "se": "Categórico" (colunas de
        // texto) e "Numérico" (colunas numéricas).
        toolbox() {
            const blocos = (tipos) => tipos.map(type => ({ kind: 'block', type }));
            return {
                kind: 'categoryToolbox',
                contents: [
                    { kind: 'category', name: 'Geral', colour: COR_BLOCO_GERAL, contents: blocos(['se', 'pintar', 'desenhar', 'tocar_nota']) },
                    { kind: 'category', name: 'Categórico', colour: COR_BLOCO_CONDICAO, contents: blocos(['condicao_texto', 'condicao_texto_diferente']) },
                    { kind: 'category', name: 'Numérico', colour: COR_BLOCO_NUMERICO, contents: blocos(['condicao_numero', 'condicao_entre']) }
                ]
            };
        },
        criarWorkspace() {
            // Criar workspace
            // markRaw: sem isso o Vue envolve o workspace em um Proxy reativo.
            // Os blocos criados atraves do Proxy ficam com block.workspace !== workspace
            // interno do Blockly, e a verificacao de conexao falha com
            // "Blocks not on same workspace" (blocos nao encaixam).
            this.workspace = markRaw(Blockly.inject('blocklyDiv', {
                toolbox: this.toolbox(),
                // Imagens dos controles (zoom, centralizar, lixeira). O
                // padrão do Blockly (blockly-demo.appspot.com) saiu do ar;
                // usa as do mesmo pacote carregado no index.html
                media: 'https://unpkg.com/blockly@10/media/',
                // Biblioteca de blocos no topo: categorias lado a lado
                horizontalLayout: true,
                toolboxPosition: 'start',
                zoom: {
                    controls: true,
                    wheel: true,
                    startScale: 1.0,
                    maxScale: 3,
                    minScale: 0.3,
                    scaleSpeed: 1.2
                },
                trashcan: true,
                // Sem "Desabilitar bloco" no menu do botão direito: quem
                // desabilita é marcarSoltos
                disable: false,
                scrollbars: true,
                move: {
                    scrollbars: {
                        horizontal: true,
                        vertical: true
                    },
                    drag: true,
                    wheel: true
                },
                grid: {
                    spacing: 20,
                    length: 3,
                    colour: '#d5d5d5',
                    snap: true
                },
                theme: temaClic()
            }));

            this.carregarBlocosIniciais();

            // Encaixar ou soltar um bloco habilita ou desabilita (ao soltar
            // o mouse, não durante o arrasto)
            this.workspace.addChangeListener((evento) => {
                if (evento.isUiEvent || this.workspace.isDragging()) return;
                this.marcarSoltos(this.workspace);
            });

            // Forçar resize do workspace
            Blockly.svgResize(this.workspace);

            console.log('✅ Workspace pronto com bloco inicial!');
        },
        // Blocos fora do "para cada país" não executam: ficam desabilitados
        // (apagados, com listras) até serem encaixados nele
        marcarSoltos(workspace) {
            const grava = Blockly.Events.getRecordUndo();
            // Não é uma ação do aluno: fica fora do desfazer
            Blockly.Events.setRecordUndo(false);
            try {
                for (const raiz of workspace.getTopBlocks(false)) {
                    const executa = raiz.type === 'iniciar_programa';
                    for (const bloco of raiz.getDescendants(false)) {
                        if (bloco.isEnabled() !== executa) bloco.setEnabled(executa);
                    }
                }
            } finally {
                Blockly.Events.setRecordUndo(grava);
            }
        },
        // Workspace novo: só o bloco "para cada país"
        carregarBlocosIniciais() {
            const blocosIniciais = `
                <xml xmlns="https://developers.google.com/blockly/xml">
                    <block type="iniciar_programa" x="20" y="20"></block>
                </xml>
            `;
            Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(blocosIniciais), this.workspace);
        },
        // Copia para estados os blocos do modelo em exibição
        guardarModelo() {
            if (!this.workspace) return;
            this.estados[this.modelo] = Blockly.serialization.workspaces.save(this.workspace);
        },
        // Botões "Modelo 1, 2, 3": guarda os blocos do modelo em exibição
        // e mostra os do escolhido
        trocarModelo(modelo) {
            if (modelo === this.modelo || !this.workspace) return;
            // Fecha menus e seletores abertos sobre um bloco que vai sair
            Blockly.hideChaff();
            this.guardarModelo();
            this.modelo = modelo;
            this.carregarEstado(this.estados[modelo]);
            this.$emit('trocar-modelo', modelo);
        },
        // Blocos de cada modelo (JSON do Blockly), para o arquivo do
        // projeto. null nos modelos em que o aluno não montou nada além do
        // "para cada país".
        exportarModelos() {
            this.guardarModelo();
            return this.estados.map(estado => {
                const temBlocos = (estado?.blocks?.blocks || []).some(b => b.type !== 'iniciar_programa' || b.inputs);
                return temBlocos ? estado : null;
            });
        },
        // Substitui os blocos de todos os modelos pelos do arquivo (null:
        // modelo vazio) e mostra o modelo pedido. Lança erro se algum não
        // puder ser carregado (arquivo de outra versão, por exemplo),
        // deixando tudo como estava.
        importarModelos(estados, modelo = 0) {
            const novos = Array.from({ length: TOTAL_MODELOS }, (_, i) => estados[i] || null);
            // Confere antes todos os modelos, inclusive os que não vão
            // aparecer agora
            for (const estado of novos) {
                if (estado) this.comWorkspaceOculto(estado, () => {});
            }
            this.guardarModelo();
            const anterior = this.estados[this.modelo];
            const escolhido = Number.isInteger(modelo) && modelo >= 0 && modelo < TOTAL_MODELOS ? modelo : 0;
            try {
                this.carregarEstado(novos[escolhido]);
            } catch (error) {
                this.carregarEstado(anterior);
                throw error;
            }
            this.estados = novos;
            this.modelo = escolhido;
        },
        // Carrega um estado num workspace sem tela, só enquanto dura fn, e
        // devolve o resultado dela
        comWorkspaceOculto(estado, fn) {
            const oculto = new Blockly.Workspace();
            Blockly.Events.disable();
            try {
                Blockly.serialization.workspaces.load(estado, oculto);
                return fn(oculto);
            } finally {
                oculto.dispose();
                Blockly.Events.enable();
            }
        },
        carregarEstado(estado) {
            // Sem eventos: a troca não deve entrar no histórico de desfazer
            Blockly.Events.disable();
            try {
                this.workspace.clear();
                if (estado) {
                    Blockly.serialization.workspaces.load(estado, this.workspace);
                } else {
                    this.carregarBlocosIniciais();
                }
                // Sem eventos, o listener de criarWorkspace não roda
                this.marcarSoltos(this.workspace);
            } finally {
                Blockly.Events.enable();
            }
            this.workspace.clearUndo();
            Blockly.svgResize(this.workspace);
        },
        // Botão "Abrir projeto": lê o .json escolhido e repassa ao App
        async escolherArquivo(event) {
            const arquivo = event.target.files[0];
            // Permite escolher o mesmo arquivo de novo depois
            event.target.value = '';
            if (!arquivo) return;
            let projeto;
            try {
                projeto = JSON.parse(await arquivo.text());
            } catch (error) {
                alert('Não foi possível ler o arquivo: não é um JSON válido.');
                return;
            }
            this.$emit('abrir-projeto', projeto);
        },
        // Condição encaixada num bloco "se", como {rotulo, detalhe,
        // coluna}: o rótulo aparece na legenda e o detalhe (com o nome da
        // coluna) no title. null se o "se" está sem condição.
        descreverCondicao(se) {
            const cond = se.getInputTargetBlock('COND');
            if (!cond) return null;
            const coluna = cond.getFieldValue('COLUNA');
            const nome = this.rotuloColuna(coluna);
            if (cond.type === 'condicao_texto') {
                // O valor sozinho já identifica (ex.: "Sul")
                const valor = cond.getFieldValue('VALOR');
                return { rotulo: valor, detalhe: `${nome} = ${valor}`, coluna };
            }
            if (cond.type === 'condicao_texto_diferente') {
                const texto = `${nome} ≠ ${cond.getFieldValue('VALOR')}`;
                return { rotulo: texto, detalhe: texto, coluna };
            }
            const br = (n) => String(n).replace('.', ',');
            if (cond.type === 'condicao_entre') {
                const v1 = Number(cond.getFieldValue('VALOR1'));
                const v2 = Number(cond.getFieldValue('VALOR2'));
                const texto = `${nome} entre ${br(Math.min(v1, v2))} e ${br(Math.max(v1, v2))}`;
                return { rotulo: texto, detalhe: texto, coluna };
            }
            const op = OPERADORES.find(([, v]) => v === cond.getFieldValue('OP'))[0];
            const texto = `${nome} ${op} ${br(cond.getFieldValue('VALOR'))}`;
            return { rotulo: texto, detalhe: texto, coluna };
        },
        // Legenda do mapa: um item por bloco "Pintar" ou "Desenhar" que
        // vai executar (dentro do "para cada país"), com a cor ou o padrão
        // e as condições dos "se" que o envolvem. Sem condição, o rótulo é
        // "Todos os países". As cores vêm antes dos padrões. Devolve
        // também as colunas usadas nas condições (tooltip do mapa).
        // Cada item: { cor } ou { padrao, nomePadrao }, mais rotulo e
        // detalhe.
        montarLegenda(workspace) {
            const itens = [];
            const vistos = new Set();
            const colunas = new Set();
            const acoes = [
                ...workspace.getBlocksByType('pintar', true),
                ...workspace.getBlocksByType('desenhar', true)
            ];

            for (const bloco of acoes) {
                if (bloco.getRootBlock().type !== 'iniciar_programa') continue;

                const condicoes = [];
                for (let pai = bloco.getSurroundParent(); pai; pai = pai.getSurroundParent()) {
                    if (pai.type !== 'se') continue;
                    const condicao = this.descreverCondicao(pai);
                    if (!condicao) continue;
                    condicoes.unshift(condicao);
                    colunas.add(condicao.coluna);
                }

                const rotulo = condicoes.length
                    ? condicoes.map(c => c.rotulo).join(' e ')
                    : termosDo(this.continente).todos;
                const detalhe = condicoes.map(c => c.detalhe).join(' e ');
                const marca = bloco.type === 'pintar'
                    ? { cor: bloco.getFieldValue('COR') }
                    : { padrao: bloco.getFieldValue('PADRAO'), nomePadrao: nomeDoPadrao(bloco.getFieldValue('PADRAO')) };

                const chave = `${marca.cor || marca.padrao}|${rotulo}`;
                if (vistos.has(chave)) continue;
                vistos.add(chave);
                itens.push({ ...marca, rotulo, detalhe });
            }
            return { itens, colunas: [...colunas] };
        },
        // Programa de um modelo (o em exibição, se não disser qual) pronto
        // para o MapaPanel rodar: { codigo, legenda, colunas } ou null se
        // não há blocos dentro do "para cada país"
        programa(modelo = this.modelo) {
            if (!this.workspace || !Blockly.JavaScript) return null;
            if (modelo === this.modelo) return this.programaDoWorkspace(this.workspace);
            const estado = this.estados[modelo];
            return estado ? this.comWorkspaceOculto(estado, w => this.programaDoWorkspace(w)) : null;
        },
        programaDoWorkspace(workspace) {
            // Só o "para cada país": blocos soltos no workspace são rascunho
            // e não executam (workspaceToCode geraria o código deles fora
            // do laço, onde paisAtual não existe)
            const laco = workspace.getTopBlocks(false).find(b => b.type === 'iniciar_programa');
            if (!laco) return null;
            this.marcarSoltos(workspace);
            Blockly.JavaScript.init(workspace);
            // trim: finish põe linhas em branco antes, e o "return" que o
            // MapaPanel.rodar põe na frente do código não pode ficar sozinho
            const codigo = Blockly.JavaScript.finish(Blockly.JavaScript.blockToCode(laco)).trim();
            if (!codigo) return null;
            console.log('📝 Código:', codigo);
            const legenda = this.montarLegenda(workspace);
            return { codigo, legenda: legenda.itens, colunas: legenda.colunas };
        }
    }
};

// Padrões (hachuras) do bloco "Desenhar": sempre pretos, desenhados por
// cima da cor do país, para cruzar dois critérios no mesmo mapa (cor
// para um, padrão para o outro). Uma única definição serve ao mapa
// (<pattern> do SVG), às opções do bloco e à legenda.

export const PADROES = [
    { id: 'listras', nome: 'Listras diagonais' },
    { id: 'horizontais', nome: 'Listras horizontais' },
    { id: 'bolinhas', nome: 'Bolinhas' },
    { id: 'xadrez', nome: 'Xadrez' },
    { id: 'cruzado', nome: 'Cruzado' }
];

export function nomeDoPadrao(id) {
    return (PADROES.find(p => p.id === id) || {}).nome || id;
}

// <pattern> do padrão, com ladrilho de lado t (unidades de quem usa) e o
// id dado
export function padraoSvg(id, idPattern, t) {
    const f = (n) => +n.toFixed(3);
    let girar = false;
    let conteudo;
    switch (id) {
        case 'listras':
            girar = true;
            conteudo = `<rect width="${f(t * 0.3)}" height="${f(t)}"/>`;
            break;
        case 'horizontais':
            conteudo = `<rect width="${f(t)}" height="${f(t * 0.3)}"/>`;
            break;
        case 'bolinhas':
            conteudo = `<circle cx="${f(t / 2)}" cy="${f(t / 2)}" r="${f(t * 0.2)}"/>`;
            break;
        case 'xadrez':
            conteudo = `<rect width="${f(t / 2)}" height="${f(t / 2)}"/>` +
                `<rect x="${f(t / 2)}" y="${f(t / 2)}" width="${f(t / 2)}" height="${f(t / 2)}"/>`;
            break;
        case 'cruzado':
            girar = true;
            conteudo = `<rect width="${f(t * 0.2)}" height="${f(t)}"/>` +
                `<rect width="${f(t)}" height="${f(t * 0.2)}"/>`;
            break;
        default:
            conteudo = '';
    }
    return `<pattern id="${idPattern}" patternUnits="userSpaceOnUse" width="${f(t)}" height="${f(t)}"` +
        (girar ? ' patternTransform="rotate(45)"' : '') +
        ` fill="#000">${conteudo}</pattern>`;
}

// Amostra do padrão (fundo branco, borda cinza) como imagem data: URI,
// para as opções do bloco e a legenda do mapa
export function amostraDoPadrao(id, largura = 36, altura = 24) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}">` +
        `<defs>${padraoSvg(id, 'p', 8)}</defs>` +
        `<rect width="${largura}" height="${altura}" fill="#fff"/>` +
        `<rect width="${largura}" height="${altura}" fill="url(#p)"/>` +
        `<rect x="0.5" y="0.5" width="${largura - 1}" height="${altura - 1}" fill="none" stroke="#888"/>` +
        `</svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

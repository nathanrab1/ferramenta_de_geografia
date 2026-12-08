// Notas do bloco "Tocar nota": a escala de Dó maior, do Dó central ao
// Dó seguinte (as teclas brancas de uma oitava). O som é sintetizado
// pelo navegador (Web Audio), sem arquivos de áudio. Cada nota tem uma
// cor (como nos sinos e tubos coloridos de musicalização) usada nas
// teclas do seletor.

export const NOTAS = [
    { id: 'do', nome: 'Dó', freq: 261.63, cor: '#E8574A' },
    { id: 're', nome: 'Ré', freq: 293.66, cor: '#F09A3E' },
    { id: 'mi', nome: 'Mi', freq: 329.63, cor: '#F5D04C' },
    { id: 'fa', nome: 'Fá', freq: 349.23, cor: '#7CC560' },
    { id: 'sol', nome: 'Sol', freq: 392.00, cor: '#4FB8B0' },
    { id: 'la', nome: 'Lá', freq: 440.00, cor: '#5C8BD6' },
    { id: 'si', nome: 'Si', freq: 493.88, cor: '#A070C8' },
    { id: 'do2', nome: 'Dó agudo', freq: 523.25, cor: '#E8574A' }
];

export function notaPorId(id) {
    return NOTAS.find(n => n.id === id) || null;
}

// Um único AudioContext para a página, criado no primeiro som (o
// navegador só libera áudio depois de um clique, e tocar sempre vem de
// um: no seletor ou no botão de executar)
let contexto = null;

// Toca a nota (id de NOTAS) por ~0,6 s: onda triangular (som suave, de
// flauta/xilofone) com ataque rápido e decaimento, para notas seguidas
// não se embolarem
export function tocarNota(id) {
    const nota = notaPorId(id);
    if (!nota) return;
    try {
        contexto = contexto || new (window.AudioContext || window.webkitAudioContext)();
        if (contexto.state === 'suspended') contexto.resume();
        const agora = contexto.currentTime;
        const osc = contexto.createOscillator();
        const volume = contexto.createGain();
        osc.type = 'triangle';
        osc.frequency.value = nota.freq;
        volume.gain.setValueAtTime(0.0001, agora);
        volume.gain.exponentialRampToValueAtTime(0.35, agora + 0.02);
        volume.gain.exponentialRampToValueAtTime(0.0001, agora + 0.6);
        osc.connect(volume).connect(contexto.destination);
        osc.start(agora);
        osc.stop(agora + 0.65);
    } catch (error) {
        console.warn('Som indisponível:', error);
    }
}

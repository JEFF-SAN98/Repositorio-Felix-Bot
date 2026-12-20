/**
 * Utilitário para verificar se o texto de uma mensagem significa SIM ou NÃO
 */
const dadosPrefixo = require('../configure/dono/prefixo.js');

// Pega o prefixo configurado ou usa '!' como padrão
const prefixo = dadosPrefixo.prefixo || '!';

// Lista de palavras válidas para "sim" (normais + com prefixo)
const PALAVRAS_SIM_BASE = ['sim', 's', 'simm', 'aceito', 'bora', 'vamos', 'quero', '1', 'y', 'yes'];
const PALAVRAS_SIM = [
    ...PALAVRAS_SIM_BASE,
    ...PALAVRAS_SIM_BASE.map(p => `${prefixo}${p}`)
];

// Lista de palavras válidas para "não" (normais + com prefixo)
const PALAVRAS_NAO_BASE = ['não', 'nao', 'n', 'naoo', 'recuso', 'não quero', 'nao quero', '0', 'no'];
const PALAVRAS_NAO = [
    ...PALAVRAS_NAO_BASE,
    ...PALAVRAS_NAO_BASE.map(p => `${prefixo}${p}`)
];

/**
 * Analisa o texto recebido e retorna 'sim', 'nao' ou null (se não for nenhum dos dois)
 * @param {string} texto - Texto digitado pelo usuário
 * @returns {'sim' | 'nao' | null}
 */
function verificarSimNao(texto) {
    if (!texto) return null;
    
    // Deixa em minúsculo e limpa espaços
    const textoLimpo = texto.toString().toLowerCase().trim();

    if (PALAVRAS_SIM.includes(textoLimpo)) return 'sim';
    if (PALAVRAS_NAO.includes(textoLimpo)) return 'nao';

    return null; // Não respondeu nem sim nem não
}

module.exports = {
    verificarSimNao,
    PALAVRAS_SIM,
    PALAVRAS_NAO
};
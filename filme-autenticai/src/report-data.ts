import reports from "./relatorios.json";

export const claim = reports.factual.afirmacoes[0];
export const source = reports.factual.fontes[claim.fontes[0] - 1];
export const evidence = reports.indicios.analise_ia.evidencias[0];
export const signalText = reports.indicios.texto_analisado;

// Número de cena para demonstrar o medidor. O relatório preserva pontuacao: null.
export const demonstrationScore = 100;


// «Actualizar anuncios» in Results › Ads (2026-11-30): same worker as the calendar's «Update», with its own prompt and tools.
// Reads Meta Ads numbers from Metricool and sends them through braindy_ad_stats_sync. Never changes anything in Metricool.
const METRICOOL = 'mcp__claude_ai_Metricool_Social_Media_Management';
export const ADS_TOOLS = [`${METRICOOL}__getBrandSettings`, `${METRICOOL}__getAnalyticsAvailableMetrics`, `${METRICOOL}__getAnalyticsDataByMetrics`, 'mcp__claude_ai_Braindy_App__braindy_ad_stats_sync'];

export function adsPrompt(brandId: string, metricoolBrand: string, account: string, currency: string) {
  return `Actualiza los anuncios de Meta de la marca "${brandId}" de Braindy App con Metricool (marca de Metricool ${metricoolBrand}, cuenta ${account}, moneda ${currency}).
Solo lees Metricool: nunca crees, cambies ni borres nada en Metricool.

1. getBrandSettings de Metricool: toma el timezone de la marca ${metricoolBrand} y la fecha de hoy en ese timezone.
2. Números por día: getAnalyticsDataByMetrics, red metaAds, conector evolution, de los últimos 10 días hasta hoy: FAEV01 impresiones, FAEV02 alcance, FAEV04 gastado, FAEV05 clics, FAEV10 valor de conversiones. Cada día → { d: "YYYY-MM-DD", impressions, reach, spend, clicks, convValue }.
3. Campañas: getAnalyticsDataByMetrics, red metaAds, conector campaigns, con FACA06 id, FACA05 nombre, FACA07 objetivo, FACA13 gastado, FACA10 impresiones, FACA12 alcance, FACA14 clics, FACA156 resultados, FACA157 etiqueta del resultado; una vez por periodo: últimos 30 días, últimos 90 días, este mes, mes pasado, últimos 365 días. Cada fila → { id, name, objective, spend, impressions, reach, clicks, results, resultLabel } (resultLabel en español y minúscula, por ejemplo "visitas al perfil"). Deja solo campañas con gasto o impresiones en ese periodo.
   Si no sabes el formato exacto de una métrica, usa getAnalyticsAvailableMetrics.
4. braindy_ad_stats_sync (conector Braindy App) con brandId "${brandId}", platform "meta", account "${account}", currency "${currency}", daily y campaigns { "30": [...], "90": [...], "month": [...], "lastMonth": [...], "365": [...] }.
   Si todo viene en cero, no envíes nada y termina en fallo.
5. Termina con una sola línea: "RESULTADO: listo — N días, M campañas" o "RESULTADO: fallo — motivo corto en español".`;
}

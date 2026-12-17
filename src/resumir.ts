import OpenAI from 'openai';

export const TIMEOUT_MS = 10000;
const MAX_INTENTOS = 4;
export const AVISO_LENGTH = 'Aviso: la respuesta se cortó por el tope de tokens.';

export interface Configuracion {
  apiKey: string;
  modelo: string;
  baseURL?: string;
}

// Estas dependencias permiten verificar la política sin esperas ni llamadas reales.
export interface Dependencias {
  fetch?: typeof globalThis.fetch;
  esperar?: (ms: number) => Promise<void>;
  aleatorio?: () => number;
  alReintentar?: (evento: Reintento) => void;
}

export interface Reintento {
  proximoIntento: number;
  maxIntentos: number;
  esperaMs: number;
  motivo: string;
}

export function configuracionDesdeEnv(env: NodeJS.ProcessEnv): Configuracion {
  if (!env.OPENAI_API_KEY?.trim()) throw new Error('Falta OPENAI_API_KEY.');
  if (!env.MODELO?.trim()) throw new Error('Falta MODELO.');
  return {
    apiKey: env.OPENAI_API_KEY.trim(),
    modelo: env.MODELO.trim(),
    baseURL: env.OPENAI_BASE_URL?.trim() || undefined,
  };
}

function esPasajero(error: unknown): boolean {
  return error instanceof OpenAI.APIConnectionError ||
    (error instanceof OpenAI.APIError && error.status !== undefined &&
      (error.status === 429 || (error.status >= 500 && error.status <= 599)));
}

function causaSegura(error: unknown): string {
  if (error instanceof OpenAI.APIConnectionTimeoutError) return `se superó el timeout de ${TIMEOUT_MS / 1000} segundos`;
  if (error instanceof OpenAI.APIConnectionError) return 'error de conexión';
  if (error instanceof OpenAI.APIError && error.status !== undefined) return `HTTP ${error.status}`;
  return 'respuesta inválida o error inesperado';
}

export async function resumir(texto: string, config: Configuracion, deps: Dependencias = {}) {
  if (!config.apiKey.trim() || !config.modelo.trim()) throw new Error('Faltan OPENAI_API_KEY o MODELO.');
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    maxRetries: 0,
    timeout: TIMEOUT_MS,
    fetch: deps.fetch,
  });
  const esperar = deps.esperar ?? ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const aleatorio = deps.aleatorio ?? Math.random;

  for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
    try {
      const respuesta = await client.chat.completions.create({
        model: config.modelo,
        stream: false,
        max_tokens: 10,
        messages: [
          { role: 'system', content: 'Resume el texto del usuario en exactamente tres puntos numerados. Devuelve únicamente esos tres puntos, en el idioma del texto.' },
          { role: 'user', content: texto },
        ],
      });
      const choice = respuesta.choices[0];
      if (!choice || (choice.finish_reason !== 'stop' && choice.finish_reason !== 'length')) {
        throw new Error('Motivo de parada inesperado.');
      }
      const resumen = choice.message.content?.trim() ?? '';
      if (!resumen && choice.finish_reason !== 'length') throw new Error('Respuesta vacía.');
      return { resumen, truncado: choice.finish_reason === 'length' };
    } catch (error) {
      if (!esPasajero(error) || intento === MAX_INTENTOS) {
        const detalle = error instanceof OpenAI.APIError && error.status !== undefined
          ? error.message.replace(new RegExp(`^${error.status}\\s*`), '').replace(/[\r\n\u2028\u2029]+/g, ' ').split(config.apiKey).join('[clave oculta]')
          : '';
        throw new Error(`No se pudo generar el resumen tras ${intento} intento(s): ${causaSegura(error)}${detalle ? `: ${detalle}` : '.'}`);
      }
      const esperaMs = aleatorio() * 1000 * 2 ** (intento - 1);
      deps.alReintentar?.({
        proximoIntento: intento + 1,
        maxIntentos: MAX_INTENTOS,
        esperaMs,
        motivo: causaSegura(error),
      });
      await esperar(esperaMs);
    }
  }
  throw new Error('No se pudo generar el resumen.');
}

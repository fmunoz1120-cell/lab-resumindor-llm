import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { configuracionDesdeEnv } from './resumir.js';

export function cargarConfiguracion(
  env: NodeJS.ProcessEnv = process.env,
  archivo = fileURLToPath(new URL('../.env', import.meta.url)),
) {
  const variables = { ...env };
  // Una variable exportada vacía no debe ocultar la configuración del archivo.
  for (const nombre of ['OPENAI_API_KEY', 'MODELO', 'OPENAI_BASE_URL']) {
    if (!variables[nombre]?.trim()) delete variables[nombre];
  }
  dotenv.config({ path: archivo, processEnv: variables, quiet: true });
  return configuracionDesdeEnv(variables);
}

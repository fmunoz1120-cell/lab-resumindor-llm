import { cargarConfiguracion } from './configuracion.js';
import { AVISO_LENGTH, resumir } from './resumir.js';

async function main() {
  const config = cargarConfiguracion();
  const args = process.argv.slice(2);
  let texto = args.join(' ');
  if (args.length === 0 && !process.stdin.isTTY) {
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) texto += chunk;
  }
  const resultado = await resumir(texto, config, {
    alReintentar: ({ motivo, proximoIntento, maxIntentos, esperaMs }) => {
      process.stderr.write(`Reintento ${proximoIntento}/${maxIntentos}: ${motivo}; esperando ${(esperaMs / 1000).toFixed(2)} s.\n`);
    },
  });
  if (resultado.truncado) process.stderr.write(`${AVISO_LENGTH}\n`);
  if (resultado.resumen) process.stdout.write(`${resultado.resumen}\n`);
}

main().catch((error: unknown) => {
  const mensaje = error instanceof Error ? error.message : 'Error inesperado.';
  process.stderr.write(`Error: ${mensaje.replace(/[\r\n\u2028\u2029]+/g, ' ')}\n`);
  process.exitCode = 1;
});

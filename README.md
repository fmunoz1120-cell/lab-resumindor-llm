# Resumidor en TypeScript

Requiere Node.js 20 o posterior. Instalar con `npm install` y configurar `.env` usando `.env.example` como referencia: `OPENAI_API_KEY`, `MODELO` y, opcionalmente, `OPENAI_BASE_URL` para un servicio compatible con Chat Completions. No publicar la clave.

```bash
npm start -- "Texto que quieres resumir"
cat documento.txt | npm start --silent
```

El archivo `.env` se carga desde la raíz del proyecto, independientemente del directorio de ejecución.

El argumento tiene prioridad sobre la entrada estándar. Si no se proporciona texto, se envía contenido vacío al servicio para que este lo valide. Un HTTP 400 muestra el mensaje real del proveedor y falla al primer intento. El resumen se solicita en exactamente tres puntos, en el idioma del texto, con un límite de 300 tokens.

Cada intento tiene un timeout de 10 segundos que cancela la petición. Hay como máximo cuatro intentos totales. Solo se reintentan HTTP 429, HTTP 500–599, timeouts y errores de conexión. Las tres esperas se eligen uniformemente entre 0 y 1, 2 y 4 segundos. Los reintentos internos del SDK están desactivados.

La CLI muestra cada reintento en stderr antes de esperar, por ejemplo: `Reintento 2/4: HTTP 429; esperando 0.42 s.` El resumen se escribe en stdout. Si el primer intento funciona, no aparece ningún mensaje de reintento.

Antes de mostrar el resultado se revisa `finish_reason`. Si es `length`, se imprime un aviso en stderr y el contenido parcial en stdout, sin reintentar y con código de salida 0. Cualquier fallo definitivo produce una línea de error en stderr y código de salida 1. Los errores HTTP incluyen el mensaje del proveedor; se oculta la clave configurada si aparece en él.

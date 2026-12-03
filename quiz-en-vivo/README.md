# Quiz en Vivo 🏕️

Concurso en vivo estilo trivia: el administrador crea preguntas con imágenes, el presentador proyecta un **QR**, la gente vota desde el celular **sin registrarse** (1 voto por pregunta por teléfono) y los resultados aparecen animados en la pantalla grande: gráfico de barras, confeti, ranking y podio final.

## Cómo usarlo

```bash
cd quiz-en-vivo
npm install
npm start
```

- **Admin:** http://localhost:3000/admin.html (clave por defecto: `camping`)
- Viene precargado el concurso **"¿Cuánto sabes sobre el Camping?"** con sus 9 preguntas.
- Botón **▶ Presentar**: abre la pantalla para proyectar, con QR y PIN. Los celulares escanean, ponen su nombre y esperan. Después se presiona **Comenzar**.

### Panel de administración
- Crear, editar y eliminar concursos.
- Preguntas: texto, imagen (clic o arrastrar), tiempo (5–120 s), reordenar, duplicar y eliminar.
- Alternativas: de 2 a 6, cada una con texto e **imagen opcional**, y una o más correctas (✓).
- Historial de partidas con los votos de cada pregunta y el ranking.

### Dinámica del juego
1. Cuenta regresiva "¡Prepárense!" (3 s) → pregunta con temporizador.
2. Los celulares muestran las alternativas como botones grandes. Al tocar una, el voto queda registrado.
3. La pregunta se cierra cuando vota todo el mundo, se acaba el tiempo o el presentador presiona "Saltar".
4. Resultados: barras animadas, la respuesta correcta destacada, confeti y top 5. Cada celular muestra ¡Correcto!/Incorrecto y los puntos.
5. Al final: podio animado con fanfarria.

Puntaje: respuesta correcta = 500 a 1000 puntos según la rapidez.

## Configuración (variables de entorno)
| Variable | Uso |
|---|---|
| `PORT` | Puerto (por defecto 3000) |
| `ADMIN_PASSWORD` | Clave del panel (por defecto `camping`) |
| `PUBLIC_URL` | URL pública para el QR (ej. `https://mi-quiz.onrender.com`). Si no se define, se usa la IP de la red local. |
| `DATA_DIR` | Dónde se guardan `db.json` y las imágenes (por defecto `./data`) |

## Importante para que los celulares se conecten
- **Misma red WiFi:** si corre en un notebook, el QR apunta a la IP local (ej. `http://192.168.1.20:3000/play`). Los teléfonos deben estar en la misma WiFi.
- **Por internet (datos móviles):** se debe publicar en un servicio que soporte WebSockets y disco persistente, como Render, Railway o Fly.io, y definir `PUBLIC_URL`. Vercel no sirve porque no mantiene conexiones en tiempo real.

## Sobre "un voto por teléfono"
Cada teléfono recibe una cookie anónima y el servidor rechaza un segundo voto para la misma pregunta. No requiere registro. Igual que en cualquier sistema sin registro, alguien que borre las cookies o abra una ventana incógnito podría entrar como un jugador nuevo.

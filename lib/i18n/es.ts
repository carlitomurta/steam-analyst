import type { Messages } from "./pt-BR.ts";

export const es: Messages = {
  meta: {
    flag: "🇪🇸",
    name: "Español",
    short: "ES",
    intl: "es-ES",
    speech: "es-ES",
    modelLanguage: "español",
  },
  header: {
    title: "Steam Analyst · ClickHouse + Generative UI",
    theme: "Cambiar tema",
    language: "Idioma",
    model: "Modelo",
    fallbackHint:
      "Si el modelo elegido no está disponible o llega al límite, los otros entran automáticamente.",
    free: "gratis",
  },
  thread: {
    welcome: "Pregunta lo que quieras sobre ~140 mil juegos de Steam",
    placeholder: "Pregunta o haz clic en el micrófono…",
    discardRecording: "Descartar grabación",
    reasoning: "Razonamiento",
  },
  tool: {
    running: "Ejecutando la herramienta",
    waiting: "Esperando la herramienta",
    used: "Usó la herramienta",
    cancelled: "Herramienta cancelada",
    failed: "La herramienta falló",
    cancelledShort: "Cancelado",
    unfinished: "La consulta no terminó",
    invalidInput:
      "El modelo envió parámetros inválidos a esta herramienta y lo intentará de nuevo",
    loading: {
      rank_by: "Calculando el ranking en ClickHouse…",
      trend_over_time: "Agregando año por año…",
      compare_scatter: "Muestreando juegos en la base…",
      search_games: "Buscando juegos…",
      show_game: "Cargando la ficha del juego…",
      run_query: "Ejecutando SQL vía MCP…",
    },
  },
  card: {
    showSql: "Ver SQL",
    hideSql: "Ocultar SQL",
    params: "parámetros",
    rowsRead: "filas leídas",
    processed: "procesados",
    back: "Volver",
    askAgent: "Preguntar al agente",
    noAutoDetail: "Este elemento no tiene detalle automático.",
    askPrompt: (label: string) => `Analiza con más detalle: "${label}"`,
    cancel: "Cancelar",
    games: "juegos",
    topGames: "Top juegos",
    topGamesOf: "Top juegos de",
    noGames: "No se encontraron juegos.",
    clickBar: "Haz clic en una barra para ver los juegos",
    clickSlice: "Haz clic en una porción para ver los juegos",
    clickBarGame: "Haz clic en una barra para ver el juego",
    clickYear: "Haz clic en un año para ver los juegos",
    scatterHint:
      "Muestra hecha en la base · haz clic en un punto para ver el juego",
  },
  nextSteps: { title: "Explora también", yes: "Sí", no: "No" },
  sql: {
    clickToDrill:
      "Haz clic en un elemento para ver sus juegos (directo en ClickHouse, sin IA)",
    radarHint: "Cada eje va de 0 a 100% del mayor valor de esa medida",
    viaMcp: "SQL vía MCP",
    fixedOnAttempt: (n: number) => `corregido en el intento ${n}`,
    attemptFailed: (n: number) => `El intento ${n} falló`,
    unavailable:
      "El SQL personalizado no está disponible temporalmente. Puedes buscar juegos y consultar rankings.",
    gaveUp: "Límite de intentos alcanzado",
    rows: "filas",
    showTable: "ver tabla",
    hideTable: "ocultar tabla",
  },
  game: {
    free: "Gratis",
    price: "Precio",
    rating: "Valoración",
    reviews: "Reseñas",
    owners: "Propietarios",
    peak: "Pico simultáneo",
    playtime: "Tiempo medio",
    revenue: "Ingresos estimados",
  },
  metrics: {
    games: "Juegos",
    owners: "Propietarios estimados",
    revenue: "Ingresos estimados (US$)",
    reviews: "Reseñas",
    avg_rating: "Valoración ajustada media (%)",
    avg_price: "Precio medio (US$)",
    avg_playtime: "Tiempo de juego medio (h)",
    peak_ccu: "Pico de jugadores simultáneos",
  },
  dimensions: {
    genre: "Género",
    tag: "Etiqueta",
    category: "Categoría",
    publisher: "Editora",
    developer: "Desarrolladora",
    year: "Año",
    platform: "Plataforma",
    game: "Juego",
  },
  fields: {
    price: "Precio (US$)",
    rating: "Valoración ajustada (%)",
    owners: "Propietarios estimados",
    revenue: "Ingresos estimados (US$)",
    reviews: "Reseñas",
    playtime: "Tiempo de juego (h)",
    peak_ccu: "Pico de jugadores",
    metacritic: "Metacritic",
    achievements: "Logros",
    release_date: "Lanzamiento",
  },
  suggestions: [
    {
      title: "Radiografía de RPG",
      label: "panel con 3 gráficos",
      prompt:
        "Arma un panel sobre RPG: lanzamientos por año apilados por las 4 etiquetas más comunes, top 10 juegos por ingresos estimados y precio vs valoración en burbujas por número de dueños",
    },
    {
      title: "Etiquetas que combinan",
      label: "¿qué va con roguelike?",
      prompt:
        "¿Qué etiquetas combinan mejor con roguelike? Muestra cuántos juegos tiene cada par en barras y los ingresos estimados en línea",
    },
    {
      title: "Veteranas vs debutantes",
      label: "en un gráfico de radar",
      prompt:
        "¿Las publishers veteranas (primer juego antes de 2010) hacen mejores juegos que las debutantes? Compara valoración ajustada, ingresos estimados, tiempo de juego y precio medios en un radar",
    },
    {
      title: "Mapa de calor",
      label: "valoración por género y año",
      prompt:
        "Mapa de calor de la valoración ajustada media por género y año de lanzamiento, de 2015 a 2024, para los 8 géneros con más juegos",
    },
    {
      title: "Mejor mes",
      label: "para lanzar un indie",
      prompt:
        "¿Cuál es el mejor mes para lanzar un juego indie? Muestra los lanzamientos en barras y la valoración ajustada media en línea, por mes",
    },
    {
      title: "Campeón de ingresos",
      label: "ficha + treemap de etiquetas",
      prompt:
        "¿Qué juego indie tuvo los mayores ingresos estimados? Muestra su ficha y un treemap de las 12 etiquetas con más ingresos estimados entre los indies",
    },
  ],
};

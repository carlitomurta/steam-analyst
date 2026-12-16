// UI text in Portuguese (the default language). en.ts and es.ts follow this shape.
export const ptBR = {
  meta: {
    flag: "🇧🇷",
    name: "Português",
    short: "PT",
    intl: "pt-BR",
    speech: "pt-BR",
    modelLanguage: "português do Brasil",
  },
  header: {
    title: "Steam Analyst · ClickHouse + Generative UI",
    theme: "Alternar tema",
    language: "Idioma",
    model: "Modelo",
    fallbackHint:
      "Se o modelo escolhido estiver fora do ar ou no limite, os outros entram automaticamente.",
    free: "grátis",
  },
  thread: {
    welcome: "Pergunte qualquer coisa sobre ~140 mil jogos da Steam",
    placeholder: "Pergunte ou clique no microfone…",
    discardRecording: "Descartar gravação",
    reasoning: "Raciocínio",
  },
  tool: {
    running: "Executando a ferramenta",
    waiting: "Aguardando a ferramenta",
    used: "Usou a ferramenta",
    cancelled: "Ferramenta cancelada",
    failed: "Ferramenta falhou",
    cancelledShort: "Cancelado",
    unfinished: "A consulta não terminou",
    invalidInput:
      "O modelo enviou parâmetros inválidos para esta ferramenta e vai tentar de novo",
    loading: {
      rank_by: "Calculando ranking no ClickHouse…",
      trend_over_time: "Agregando ano a ano…",
      compare_scatter: "Amostrando jogos no banco…",
      search_games: "Buscando jogos…",
      show_game: "Carregando a ficha do jogo…",
      run_query: "Executando SQL via MCP…",
    },
  },
  card: {
    showSql: "Ver SQL",
    hideSql: "Esconder SQL",
    params: "parâmetros",
    rowsRead: "linhas lidas",
    processed: "processados",
    back: "Voltar",
    askAgent: "Perguntar ao agente",
    noAutoDetail: "Este item não tem detalhamento automático.",
    askPrompt: (label: string) => `Analise com mais detalhes: "${label}"`,
    cancel: "Cancelar",
    games: "jogos",
    topGames: "Top jogos",
    topGamesOf: "Top jogos de",
    noGames: "Nenhum jogo encontrado.",
    clickBar: "Clique em uma barra para ver os jogos",
    clickSlice: "Clique em uma fatia para ver os jogos",
    clickBarGame: "Clique em uma barra para ver o jogo",
    clickYear: "Clique em um ano para ver os jogos",
    scatterHint: "Amostra feita no banco · clique em um ponto para ver o jogo",
  },
  nextSteps: { title: "Explore também", yes: "Sim", no: "Não" },
  sql: {
    clickToDrill:
      "Clique em um item para ver os jogos (direto no ClickHouse, sem IA)",
    radarHint: "Cada eixo vai de 0 a 100% do maior valor daquela medida",
    viaMcp: "SQL via MCP",
    fixedOnAttempt: (n: number) => `corrigido na ${n}ª tentativa`,
    attemptFailed: (n: number) => `Tentativa ${n} falhou`,
    unavailable:
      "SQL personalizado indisponível no momento. Você ainda pode buscar jogos e consultar rankings.",
    gaveUp: "Limite de tentativas atingido",
    rows: "linhas",
    showTable: "ver tabela",
    hideTable: "esconder tabela",
  },
  game: {
    free: "Grátis",
    price: "Preço",
    rating: "Avaliação",
    reviews: "Reviews",
    owners: "Donos",
    peak: "Pico simultâneo",
    playtime: "Tempo médio",
    revenue: "Receita estimada",
  },
  metrics: {
    games: "Jogos",
    owners: "Donos estimados",
    revenue: "Receita estimada (US$)",
    reviews: "Reviews",
    avg_rating: "Avaliação ajustada média (%)",
    avg_price: "Preço médio (US$)",
    avg_playtime: "Tempo de jogo médio (h)",
    peak_ccu: "Pico de jogadores simultâneos",
  },
  dimensions: {
    genre: "Gênero",
    tag: "Tag",
    category: "Categoria",
    publisher: "Publisher",
    developer: "Desenvolvedora",
    year: "Ano",
    platform: "Plataforma",
    game: "Jogo",
  },
  fields: {
    price: "Preço (US$)",
    rating: "Avaliação ajustada (%)",
    owners: "Donos estimados",
    revenue: "Receita estimada (US$)",
    reviews: "Reviews",
    playtime: "Tempo de jogo (h)",
    peak_ccu: "Pico de jogadores",
    metacritic: "Metacritic",
    achievements: "Conquistas",
    release_date: "Lançamento",
  },
  suggestions: [
    {
      title: "Raio-x de RPG",
      label: "painel com 3 gráficos",
      prompt:
        "Monte um painel sobre RPG: lançamentos por ano empilhados pelas 4 tags mais comuns, top 10 jogos por receita estimada e preço x avaliação em bolhas pelo número de donos",
    },
    {
      title: "Tags que combinam",
      label: "o que vem junto com roguelike?",
      prompt:
        "Quais tags mais combinam com roguelike? Mostre quantos jogos têm cada par em barras e a receita estimada em linha",
    },
    {
      title: "Veteranas x estreantes",
      label: "num gráfico de radar",
      prompt:
        "Publishers veteranas (primeiro jogo antes de 2010) fazem jogos melhores que as estreantes? Compare avaliação ajustada, receita estimada, tempo de jogo e preço médios num radar",
    },
    {
      title: "Mapa de calor",
      label: "avaliação por gênero e ano",
      prompt:
        "Mapa de calor da avaliação ajustada média por gênero e ano de lançamento, de 2015 a 2024, para os 8 gêneros com mais jogos",
    },
    {
      title: "Melhor mês",
      label: "para lançar um indie",
      prompt:
        "Qual o melhor mês para lançar um jogo indie? Mostre lançamentos em barras e avaliação ajustada média em linha, por mês",
    },
    {
      title: "Campeão de receita",
      label: "ficha + treemap de tags",
      prompt:
        "Qual jogo indie teve a maior receita estimada? Mostre a ficha dele e um treemap das 12 tags com mais receita estimada entre os indies",
    },
  ],
};

export type Messages = typeof ptBR;
